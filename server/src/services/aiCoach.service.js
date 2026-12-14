import { config } from '../config/env.js'
import { AiUsage, FocusSession, Habit, HabitLog, Task, User } from '../models/index.js'
import { DEFAULT_TIMEZONE, formatDateInTimeZone, normalizeTimeZone } from '../utils/date.js'
import { AppError } from '../utils/errors.js'
import { getProductivityScore } from './analytics.service.js'
import { generateAiCompletion, isAiProviderConfigured } from './aiProvider.service.js'
import { getUserEntitlement } from './subscription.service.js'
import { getUserXpSummary, getWeekDateBounds } from './xp.service.js'

const buildPermittedCoachContext = async (userId) => {
  const user = await User.findById(userId)
    .select('displayName timezone preferences.weekStartsOn preferences.focusAreas')
    .lean()
  if (!user) {
    throw new AppError('User account not found', 404, 'USER_NOT_FOUND')
  }

  const tz = normalizeTimeZone(user.timezone || DEFAULT_TIMEZONE)
  const weekBounds = getWeekDateBounds(tz, user.preferences?.weekStartsOn || 'monday')
  const periodKey = weekBounds.today.slice(0, 7)

  const [scoreData, xpSummary, activeHabitsCount, weekHabitLogs, weekTasks, weekFocus] =
    await Promise.all([
      getProductivityScore(userId, { date: weekBounds.today }),
      getUserXpSummary(userId, { timeZone: tz, historyLimit: 1 }),
      Habit.countDocuments({ userId, status: 'active' }),
      HabitLog.countDocuments({
        userId,
        status: 'completed',
        scheduledDate: { $gte: weekBounds.weekStartDate, $lte: weekBounds.weekEndDate }
      }),
      Task.find({
        userId,
        scheduledDate: { $gte: weekBounds.weekStartDate, $lte: weekBounds.weekEndDate }
      })
        .select('status')
        .lean(),
      FocusSession.find({
        userId,
        status: 'completed',
        isValidForScoring: true,
        localDate: { $gte: weekBounds.weekStartDate, $lte: weekBounds.weekEndDate }
      })
        .select('actualDurationSeconds')
        .lean()
    ])

  const tasksCompletedWeek = weekTasks.filter((t) => t.status === 'completed').length
  const tasksPendingWeek = weekTasks.filter((t) => t.status !== 'completed').length
  const focusMinutesWeek = Math.floor(
    weekFocus.reduce((sum, s) => sum + (Number(s.actualDurationSeconds) || 0), 0) / 60
  )

  return {
    firstName: (user.displayName || 'Student').split(' ')[0],
    timeZone: tz,
    periodKey,
    weekStartDate: weekBounds.weekStartDate,
    weekEndDate: weekBounds.weekEndDate,
    focusAreas: user.preferences?.focusAreas || ['academics'],
    todayScore: scoreData?.score ?? 0,
    components: scoreData?.components || {},
    activeHabitsCount,
    habitsCompletedWeek: weekHabitLogs,
    tasksCompletedWeek,
    tasksPendingWeek,
    focusMinutesWeek,
    level: xpSummary.level,
    totalXp: xpSummary.totalXp
  }
}

export const getAiCoachContext = async (userId) => {
  const [context, entitlement] = await Promise.all([
    buildPermittedCoachContext(userId),
    getUserEntitlement(userId)
  ])

  const usage = await AiUsage.findOne({
    userId,
    periodKey: context.periodKey
  }).lean()

  const requestCount = usage?.requestCount || 0
  const limit = entitlement.aiMonthlyLimit
  const remaining = Math.max(0, limit - requestCount)

  return {
    context,
    quota: {
      periodKey: context.periodKey,
      used: requestCount,
      limit,
      remaining,
      isPremium: entitlement.isPremium,
      planCode: entitlement.planCode
    },
    provider: {
      configured: isAiProviderConfigured(),
      name: config.ai?.provider || 'gemini',
      model: config.ai?.model || 'gemini-2.0-flash'
    }
  }
}

export const chatWithAiCoach = async (userId, { message }, options = {}) => {
  const trimmedMessage = String(message || '').trim()
  if (!trimmedMessage) {
    throw new AppError('Message cannot be empty', 400, 'EMPTY_MESSAGE')
  }
  if (trimmedMessage.length > 1000) {
    throw new AppError('Message cannot exceed 1000 characters', 400, 'MESSAGE_TOO_LONG')
  }

  const [context, entitlement] = await Promise.all([
    buildPermittedCoachContext(userId),
    getUserEntitlement(userId)
  ])

  const periodKey = formatDateInTimeZone(new Date(), context.timeZone).slice(0, 7)
  const existingUsage = await AiUsage.findOne({ userId, periodKey }).lean()
  const currentCount = existingUsage?.requestCount || 0

  if (currentCount >= entitlement.aiMonthlyLimit) {
    throw new AppError(
      `Monthly AI Coach limit reached (${currentCount}/${entitlement.aiMonthlyLimit} requests for ${periodKey}).${
        entitlement.isPremium ? '' : ' Upgrade to a Student OS Pass for 100 requests/month.'
      }`,
      429,
      'AI_QUOTA_EXCEEDED'
    )
  }

  // Strictly sanitized productivity summary — no email, no tokens, no private notes
  const systemPrompt = [
    'You are the Student OS Academic Productivity Coach. Give concise, practical, encouraging advice.',
    `Student first name: ${context.firstName}`,
    `Week: ${context.weekStartDate} to ${context.weekEndDate} (${context.timeZone})`,
    `Today Productivity Score (0.50H + 0.30T + 0.20F): ${context.todayScore}%`,
    `Active habits: ${context.activeHabitsCount}, Habit check-ins this week: ${context.habitsCompletedWeek}`,
    `Tasks this week: ${context.tasksCompletedWeek} completed, ${context.tasksPendingWeek} pending`,
    `Focus time this week: ${context.focusMinutesWeek} minutes`,
    `Level: ${context.level} (${context.totalXp} XP)`
  ].join('\n')

  const completionFn = options.completionFn || generateAiCompletion
  const aiResponse = await completionFn({
    systemPrompt,
    userMessage: trimmedMessage
  })

  const promptTokens = Number(aiResponse.promptTokens) || Math.ceil((systemPrompt.length + trimmedMessage.length) / 4)
  const completionTokens = Number(aiResponse.completionTokens) || Math.ceil(aiResponse.reply.length / 4)

  const updatedUsage = await AiUsage.findOneAndUpdate(
    { userId, periodKey },
    {
      $inc: {
        requestCount: 1,
        promptTokens,
        completionTokens,
        tokenEstimate: promptTokens + completionTokens
      },
      $set: { lastRequestAt: new Date() }
    },
    { upsert: true, returnDocument: 'after' }
  ).lean()

  return {
    reply: aiResponse.reply,
    provider: aiResponse.provider,
    model: aiResponse.model,
    quota: {
      periodKey,
      used: updatedUsage.requestCount,
      limit: entitlement.aiMonthlyLimit,
      remaining: Math.max(0, entitlement.aiMonthlyLimit - updatedUsage.requestCount),
      isPremium: entitlement.isPremium
    }
  }
}

export default {
  getAiCoachContext,
  chatWithAiCoach
}
