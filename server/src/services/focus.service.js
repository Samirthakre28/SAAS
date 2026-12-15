import crypto from 'node:crypto'
import { ActivityEvent, FocusSession, Task, XpLedger } from '../models/index.js'
import { addDaysToDateString, getTodayLocalDate, normalizeTimeZone } from '../utils/date.js'
import { runWithOptionalTransaction } from '../utils/dbTransaction.js'
import { AppError } from '../utils/errors.js'

export const MIN_VALID_FOCUS_SECONDS = 180 // 3 minutes
export const MAX_FOCUS_SECONDS = 10800 // 3 hours
export const FOCUS_DAILY_XP_CAP = 60
export const DEFAULT_DAILY_FOCUS_TARGET_MINUTES = 200
const SERVER_CLOCK_JITTER_SECONDS = 5

export const computeActiveElapsedSeconds = (session, now = new Date()) => {
  if (!session?.startedAt) return 0
  const totalSpan = Math.max(
    0,
    Math.floor((now.getTime() - new Date(session.startedAt).getTime()) / 1000)
  )
  const ongoingPauseSpan =
    session.isPaused && session.pausedAt
      ? Math.max(0, Math.floor((now.getTime() - new Date(session.pausedAt).getTime()) / 1000))
      : 0
  return Math.max(0, totalSpan - (session.totalPausedSeconds || 0) - ongoingPauseSpan)
}

export const sanitizeFocusSession = (doc) => {
  if (!doc) return null
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc }

  return {
    id: obj._id ? obj._id.toString() : obj.id,
    userId: obj.userId ? obj.userId.toString() : obj.userId,
    taskId: obj.taskId ? obj.taskId.toString() : null,
    label: obj.label,
    mode: obj.mode,
    startedAt: obj.startedAt,
    endedAt: obj.endedAt || null,
    isPaused: Boolean(obj.isPaused),
    pausedAt: obj.pausedAt || null,
    totalPausedSeconds: obj.totalPausedSeconds ?? 0,
    elapsedActiveSeconds:
      obj.status === 'in_progress'
        ? computeActiveElapsedSeconds(obj)
        : obj.actualDurationSeconds ?? 0,
    targetDurationSeconds: obj.targetDurationSeconds,
    actualDurationSeconds: obj.actualDurationSeconds ?? 0,
    actualFocusMinutes: obj.actualFocusMinutes ?? 0,
    localDate: obj.localDate,
    status: obj.status,
    isValidForScoring: Boolean(obj.isValidForScoring),
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt
  }
}

/**
 * Starts a persisted focus session (`in_progress`).
 * Automatically discards any stale orphaned in_progress session if desired, or creates a new one.
 */
export const startFocusSession = async ({ userId, userTimeZone, payload }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const localDate = getTodayLocalDate(tz)

  if (payload.taskId) {
    const taskOwned = await Task.exists({ _id: payload.taskId, userId })
    if (!taskOwned) {
      throw AppError.badRequest('Referenced taskId was not found for this user.')
    }
  }

  const session = await FocusSession.create({
    userId,
    taskId: payload.taskId || null,
    sessionToken: crypto.randomUUID(),
    label: payload.label,
    mode: payload.mode,
    startedAt: new Date(),
    targetDurationSeconds: payload.targetMinutes * 60,
    durationSeconds: 0,
    actualDurationSeconds: 0,
    actualFocusMinutes: 0,
    localDate,
    status: 'in_progress',
    isValidForScoring: false
  })

  return sanitizeFocusSession(session)
}

/**
 * Completes an `in_progress` focus session with server-side elapsed-time verification,
 * ActivityEvent sync, and capped XP award (+1 XP per 5 mins, max 60 XP/day).
 */
export const completeFocusSession = async ({ userId, sessionId, payload = {} }) => {
  const existing = await FocusSession.findOne({ _id: sessionId, userId })
  if (!existing) {
    throw AppError.notFound('Focus session not found.')
  }

  if (existing.status === 'discarded') {
    throw AppError.badRequest('Cancelled/discarded focus sessions cannot be completed.')
  }

  // Idempotent return if already completed
  if (existing.status === 'completed') {
    return {
      session: sanitizeFocusSession(existing),
      xpDelta: 0,
      usedTransaction: false
    }
  }

  const now = new Date()
  const serverElapsedSeconds = computeActiveElapsedSeconds(existing, now)
  const ongoingPauseSpan =
    existing.isPaused && existing.pausedAt
      ? Math.max(0, Math.floor((now.getTime() - new Date(existing.pausedAt).getTime()) / 1000))
      : 0
  const finalTotalPausedSeconds = (existing.totalPausedSeconds || 0) + ongoingPauseSpan

  let verifiedSeconds
  if (payload.elapsedSeconds !== undefined) {
    if (payload.elapsedSeconds > serverElapsedSeconds + SERVER_CLOCK_JITTER_SECONDS) {
      throw AppError.badRequest(
        'Reported duration exceeds actual elapsed time since session start.'
      )
    }
    verifiedSeconds = Math.min(payload.elapsedSeconds, MAX_FOCUS_SECONDS)
  } else {
    verifiedSeconds = Math.min(
      serverElapsedSeconds,
      existing.targetDurationSeconds,
      MAX_FOCUS_SECONDS
    )
  }

  if (verifiedSeconds < MIN_VALID_FOCUS_SECONDS) {
    throw AppError.badRequest(
      `Focus session must be at least ${MIN_VALID_FOCUS_SECONDS / 60} minutes (${MIN_VALID_FOCUS_SECONDS}s) to complete.`
    )
  }

  const actualFocusMinutes = Math.floor(verifiedSeconds / 60)
  const nextLabel = payload.label || existing.label
  const sessionIdStr = existing._id.toString()

  const applyCompletion = async (txSession = null) => {
    // Atomic transition: only ONE concurrent request can move in_progress -> completed
    const updated = await FocusSession.findOneAndUpdate(
      { _id: sessionId, userId, status: 'in_progress' },
      {
        $set: {
          status: 'completed',
          endedAt: now,
          isPaused: false,
          pausedAt: null,
          totalPausedSeconds: finalTotalPausedSeconds,
          label: nextLabel,
          durationSeconds: verifiedSeconds,
          actualDurationSeconds: verifiedSeconds,
          actualFocusMinutes,
          isValidForScoring: true
        }
      },
      { returnDocument: 'after', runValidators: true, session: txSession }
    )

    if (!updated) {
      // Lost a concurrent race to another complete/cancel request
      const latest = await FocusSession.findOne({ _id: sessionId, userId }).session(txSession)
      return { session: latest, xpDelta: 0, wonRace: false }
    }

    // Sync ActivityEvent (idempotent)
    try {
      await ActivityEvent.findOneAndUpdate(
        { userId, eventType: 'focus_completed', sourceId: sessionIdStr },
        {
          $setOnInsert: {
            userId,
            eventType: 'focus_completed',
            sourceId: sessionIdStr,
            occurredAt: now,
            localDate: updated.localDate,
            metadata: {
              sessionId: sessionIdStr,
              label: updated.label,
              mode: updated.mode,
              actualFocusMinutes
            }
          }
        },
        { upsert: true, returnDocument: 'after', session: txSession }
      )
    } catch (err) {
      if (err.code !== 11000) throw err
    }

    // Calculate +1 XP per 5 completed focus minutes, capped at 60 XP/day
    const rawXp = Math.floor(actualFocusMinutes / 5)
    let xpAwarded = 0

    if (rawXp > 0) {
      const todayXpQuery = XpLedger.find({
        userId,
        reason: 'focus_block',
        'metadata.localDate': updated.localDate,
        isReversed: false
      }).select('xpDelta')
      if (txSession) todayXpQuery.session(txSession)
      const todayEntries = await todayXpQuery
      const usedToday = todayEntries.reduce((sum, e) => sum + e.xpDelta, 0)
      const remainingCap = Math.max(0, FOCUS_DAILY_XP_CAP - usedToday)
      xpAwarded = Math.min(rawXp, remainingCap)

      if (xpAwarded > 0) {
        try {
          await XpLedger.create(
            [
              {
                userId,
                sourceEventId: `focus_complete:${sessionIdStr}`,
                reason: 'focus_block',
                xpDelta: xpAwarded,
                isReversed: false,
                metadata: {
                  sessionId: sessionIdStr,
                  localDate: updated.localDate,
                  actualFocusMinutes
                }
              }
            ],
            txSession ? { session: txSession } : undefined
          )
        } catch (err) {
          if (err.code === 11000) {
            xpAwarded = 0
          } else {
            throw err
          }
        }
      }
    }

    return { session: updated, xpDelta: xpAwarded, wonRace: true }
  }

  const { result, usedTransaction } = await runWithOptionalTransaction(
    (txSession) => applyCompletion(txSession),
    async () => {
      const res = await applyCompletion(null)
      return res
    }
  )

  return {
    session: sanitizeFocusSession(result.session),
    xpDelta: result.xpDelta,
    usedTransaction
  }
}

/**
 * Cancels/discards an `in_progress` focus session (awards 0 XP).
 */
export const cancelFocusSession = async ({ userId, sessionId }) => {
  const existing = await FocusSession.findOne({ _id: sessionId, userId })
  if (!existing) {
    throw AppError.notFound('Focus session not found.')
  }

  if (existing.status === 'completed') {
    throw AppError.badRequest('Completed focus sessions cannot be cancelled.')
  }

  if (existing.status === 'discarded') {
    return sanitizeFocusSession(existing)
  }

  existing.status = 'discarded'
  existing.endedAt = new Date()
  existing.isPaused = false
  existing.pausedAt = null
  existing.isValidForScoring = false
  await existing.save()

  return sanitizeFocusSession(existing)
}

/**
 * Pauses an active `in_progress` focus session on the server.
 */
export const pauseFocusSession = async ({ userId, sessionId }) => {
  const existing = await FocusSession.findOne({ _id: sessionId, userId })
  if (!existing) {
    throw AppError.notFound('Focus session not found.')
  }
  if (existing.status !== 'in_progress') {
    throw AppError.badRequest('Only active focus sessions can be paused.')
  }
  if (existing.isPaused) {
    return sanitizeFocusSession(existing)
  }

  existing.isPaused = true
  existing.pausedAt = new Date()
  await existing.save()

  return sanitizeFocusSession(existing)
}

/**
 * Resumes a paused `in_progress` focus session and records accumulated paused seconds.
 */
export const resumeFocusSession = async ({ userId, sessionId }) => {
  const existing = await FocusSession.findOne({ _id: sessionId, userId })
  if (!existing) {
    throw AppError.notFound('Focus session not found.')
  }
  if (existing.status !== 'in_progress') {
    throw AppError.badRequest('Only active focus sessions can be resumed.')
  }
  if (!existing.isPaused) {
    return sanitizeFocusSession(existing)
  }

  const now = new Date()
  const pauseSpan = existing.pausedAt
    ? Math.max(0, Math.floor((now.getTime() - new Date(existing.pausedAt).getTime()) / 1000))
    : 0
  existing.totalPausedSeconds = (existing.totalPausedSeconds || 0) + pauseSpan
  existing.isPaused = false
  existing.pausedAt = null
  await existing.save()

  return sanitizeFocusSession(existing)
}

/**
 * Fetches focus session history (completed + active session if any).
 */
export const getFocusSessions = async ({ userId, limit = 20 }) => {
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20))

  const [recentCompleted, activeSession] = await Promise.all([
    FocusSession.find({ userId, status: 'completed' })
      .sort({ createdAt: -1 })
      .limit(safeLimit),
    FocusSession.findOne({ userId, status: 'in_progress' }).sort({ createdAt: -1 })
  ])

  return {
    activeSession: sanitizeFocusSession(activeSession),
    sessions: recentCompleted.map(sanitizeFocusSession)
  }
}

/**
 * Returns daily and weekly focus statistics in the user's timezone.
 */
export const getFocusStats = async ({ userId, userTimeZone }) => {
  const tz = normalizeTimeZone(userTimeZone)
  const todayLocalDate = getTodayLocalDate(tz)
  const weekStartDate = addDaysToDateString(todayLocalDate, -6)

  const [weekSessions, todayXpEntries, allCompletedDates] = await Promise.all([
    FocusSession.find({
      userId,
      status: 'completed',
      isValidForScoring: true,
      localDate: { $gte: weekStartDate, $lte: todayLocalDate }
    })
      .select('localDate actualFocusMinutes')
      .lean(),
    XpLedger.find({
      userId,
      reason: 'focus_block',
      'metadata.localDate': todayLocalDate,
      isReversed: false
    })
      .select('xpDelta')
      .lean(),
    FocusSession.distinct('localDate', {
      userId,
      status: 'completed',
      isValidForScoring: true,
      localDate: { $lte: todayLocalDate }
    })
  ])

  let todayMinutes = 0
  let todaySessionsCount = 0
  let weeklyMinutes = 0

  for (const s of weekSessions) {
    weeklyMinutes += s.actualFocusMinutes || 0
    if (s.localDate === todayLocalDate) {
      todayMinutes += s.actualFocusMinutes || 0
      todaySessionsCount += 1
    }
  }

  const todayXpEarned = todayXpEntries.reduce((sum, e) => sum + e.xpDelta, 0)

  // Compute consecutive focus streak ending today or yesterday
  const dateSet = new Set(allCompletedDates)
  let focusStreak = 0
  let cursor = dateSet.has(todayLocalDate)
    ? todayLocalDate
    : addDaysToDateString(todayLocalDate, -1)

  while (dateSet.has(cursor)) {
    focusStreak += 1
    cursor = addDaysToDateString(cursor, -1)
  }

  return {
    todayLocalDate,
    todayMinutes,
    todaySessionsCount,
    targetMinutes: DEFAULT_DAILY_FOCUS_TARGET_MINUTES,
    weeklyMinutes,
    weeklySessionsCount: weekSessions.length,
    focusStreak,
    todayXpEarned,
    dailyXpCap: FOCUS_DAILY_XP_CAP
  }
}

export default {
  MIN_VALID_FOCUS_SECONDS,
  MAX_FOCUS_SECONDS,
  FOCUS_DAILY_XP_CAP,
  DEFAULT_DAILY_FOCUS_TARGET_MINUTES,
  sanitizeFocusSession,
  startFocusSession,
  pauseFocusSession,
  resumeFocusSession,
  completeFocusSession,
  cancelFocusSession,
  getFocusSessions,
  getFocusStats
}
