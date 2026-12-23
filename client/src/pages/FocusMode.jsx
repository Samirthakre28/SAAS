import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import {
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  Flame,
  Target,
  Clock,
  Volume2,
  VolumeX,
  Coffee,
  Brain,
  Check,
  Sliders,
  AlertCircle,
  Loader2,
  XCircle
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import { StatCard } from '../components/ui/StatCard.jsx'
import { ProgressBar } from '../components/ui/ProgressBar.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { focusApi, tasksApi, getApiErrorMessage } from '../services/api.js'
import { useAuth } from '../hooks/useAuth.js'
import { useGuestAuth } from '../hooks/useGuestAuth.js'

const getPrefsKey = (userId) =>
  userId ? `eupresia_preferences_${userId}` : 'eupresia_preferences_guest'

const readFocusPreferences = (userId) => {
  try {
    const raw = localStorage.getItem(getPrefsKey(userId))
    if (!raw) return {}
    return JSON.parse(raw) || {}
  } catch {
    return {}
  }
}

const PRESETS = [
  { id: 'pomodoro_25', label: 'Pomodoro', durationMinutes: 25, type: 'focus', icon: Brain },
  { id: 'pomodoro_50', label: 'Deep Work', durationMinutes: 50, type: 'focus', icon: Target },
  { id: 'custom', label: 'Custom', durationMinutes: 30, type: 'custom', icon: Sliders }
]

export const FocusMode = () => {
  const { user: authUser, isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const { requireAuthOrPrompt, consumePendingAction } = useGuestAuth()
  const savedPrefs = useMemo(() => readFocusPreferences(authUser?.id), [authUser?.id])
  const defaultFocusMins = Math.max(10, Math.min(120, Number(savedPrefs.focusDurationMinutes) || 25))
  const breakPresets = useMemo(
    () => [
      {
        id: 'short_break',
        label: 'Short Break',
        durationMinutes: Math.max(2, Math.min(30, Number(savedPrefs.shortBreakMinutes) || 5)),
        icon: Coffee
      },
      {
        id: 'long_break',
        label: 'Long Break',
        durationMinutes: Math.max(5, Math.min(60, Number(savedPrefs.longBreakMinutes) || 15)),
        icon: Coffee
      }
    ],
    [savedPrefs.shortBreakMinutes, savedPrefs.longBreakMinutes]
  )
  const [selectedPreset, setSelectedPreset] = useState(() =>
    defaultFocusMins === 25
      ? PRESETS[0]
      : defaultFocusMins === 50
      ? PRESETS[1]
      : { ...PRESETS[2], durationMinutes: defaultFocusMins }
  )
  const [customMinutes, setCustomMinutes] = useState(defaultFocusMins === 25 || defaultFocusMins === 50 ? 30 : defaultFocusMins)
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false)

  // Persisted active focus session from backend
  const [activeSession, setActiveSession] = useState(null)
  const [selectedTaskId, setSelectedTaskId] = useState('')
  const [pendingTasks, setPendingTasks] = useState([])

  // Timer State
  const initialDurationSeconds = useMemo(() => {
    if (activeSession?.targetDurationSeconds) {
      return activeSession.targetDurationSeconds
    }
    return selectedPreset.id === 'custom'
      ? customMinutes * 60
      : selectedPreset.durationMinutes * 60
  }, [activeSession, selectedPreset, customMinutes])

  const [timeLeft, setTimeLeft] = useState(defaultFocusMins * 60)
  const [isRunning, setIsRunning] = useState(false)
  const [isBreakMode, setIsBreakMode] = useState(false)
  const [sessionLabel, setSessionLabel] = useState('Deep Work Study Block')
  const [soundEnabled, setSoundEnabled] = useState(
    typeof savedPrefs.soundAlerts === 'boolean' ? savedPrefs.soundAlerts : true
  )

  // Completion Modal & Mutation States
  const [isCompletionModalOpen, setIsCompletionModalOpen] = useState(false)
  const [isMutating, setIsMutating] = useState(false)
  const [pageError, setPageError] = useState('')
  const [modalError, setModalError] = useState('')
  const [lastXpEarned, setLastXpEarned] = useState(null)

  // Backend Statistics & Session History
  const [stats, setStats] = useState({
    todayMinutes: 0,
    todaySessionsCount: 0,
    targetMinutes: 200,
    focusStreak: 0,
    todayXpEarned: 0,
    dailyXpCap: 60
  })
  const [recentSessions, setRecentSessions] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  const timerRef = useRef(null)

  const hydrateFromServer = useCallback(async () => {
    try {
      const [sessionsRes, statsRes, tasksRes] = await Promise.all([
        focusApi.getSessions({ limit: 15 }),
        focusApi.getStats(),
        tasksApi.list({ status: 'pending' })
      ])

      const sessionsData = sessionsRes.data?.data || {}
      const statsData = statsRes.data?.data || {}
      const tasksData = tasksRes.data?.data || {}

      setRecentSessions(Array.isArray(sessionsData.sessions) ? sessionsData.sessions : [])
      setPendingTasks(Array.isArray(tasksData.tasks) ? tasksData.tasks : [])
      setStats({
        todayMinutes: statsData.todayMinutes ?? 0,
        todaySessionsCount: statsData.todaySessionsCount ?? 0,
        targetMinutes: statsData.targetMinutes ?? 200,
        focusStreak: statsData.focusStreak ?? 0,
        todayXpEarned: statsData.todayXpEarned ?? 0,
        dailyXpCap: statsData.dailyXpCap ?? 60
      })

      const serverActive = sessionsData.activeSession || null
      if (serverActive) {
        setActiveSession(serverActive)
        setSessionLabel(serverActive.label || 'Deep Work')
        const elapsed =
          typeof serverActive.elapsedActiveSeconds === 'number'
            ? serverActive.elapsedActiveSeconds
            : Math.max(
                0,
                Math.floor((Date.now() - new Date(serverActive.startedAt).getTime()) / 1000)
              )
        const remaining = Math.max(0, serverActive.targetDurationSeconds - elapsed)
        setTimeLeft(remaining)
        setIsRunning(!serverActive.isPaused && remaining > 0)
        if (remaining === 0) {
          setIsCompletionModalOpen(true)
        }
      } else {
        setActiveSession(null)
      }
      setPageError('')
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Failed to load focus sessions.'))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAuthLoading) return
    if (!isAuthenticated) {
      setRecentSessions([])
      setStats({
        todayMinutes: 0,
        todaySessionsCount: 0,
        targetMinutes: 200,
        focusStreak: 0,
        todayXpEarned: 0,
        dailyXpCap: 60
      })
      setPendingTasks([])
      setActiveSession(null)
      setPageError('')
      setIsLoading(false)
      return
    }
    let isMounted = true
    const init = async () => {
      if (!isMounted) return
      await hydrateFromServer()
    }
    init()
    return () => {
      isMounted = false
    }
  }, [isAuthLoading, isAuthenticated, hydrateFromServer])

  useEffect(() => {
    if (!isAuthenticated || isLoading) return
    consumePendingAction('START_FOCUS')
  }, [isAuthenticated, isLoading, consumePendingAction])

  // Manage Timer Interval
  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current)
            timerRef.current = null
            setIsRunning(false)
            if (!isBreakMode) {
              setIsCompletionModalOpen(true)
            }
            return 0
          }
          return prev - 1
        })
      }, 1000)
    } else if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }, [isRunning, isBreakMode])

  const handleSelectPreset = (preset) => {
    if (activeSession || isMutating) return
    if (preset.id === 'custom') {
      setIsCustomModalOpen(true)
      return
    }
    setIsBreakMode(false)
    setIsRunning(false)
    setSelectedPreset(preset)
    setTimeLeft(preset.durationMinutes * 60)
  }

  const handleStartBreak = (brk) => {
    if (activeSession || isMutating) return
    setIsBreakMode(true)
    setIsRunning(true)
    setTimeLeft(brk.durationMinutes * 60)
  }

  const handleSaveCustomDuration = (e) => {
    e.preventDefault()
    const mins = Math.max(3, Math.min(180, Number(customMinutes) || 30))
    setCustomMinutes(mins)
    const customPreset = {
      ...PRESETS.find((p) => p.id === 'custom'),
      durationMinutes: mins
    }
    setIsBreakMode(false)
    setSelectedPreset(customPreset)
    setTimeLeft(mins * 60)
    setIsRunning(false)
    setIsCustomModalOpen(false)
  }

  // Start / Pause / Resume persisted focus session
  const handleStartPause = async () => {
    if (isMutating) return
    setPageError('')
    setLastXpEarned(null)

    if (isBreakMode) {
      setIsRunning((prev) => !prev)
      return
    }

    if (activeSession) {
      setIsMutating(true)
      try {
        const res = isRunning
          ? await focusApi.pause(activeSession.id)
          : await focusApi.resume(activeSession.id)
        const updatedSession = res.data?.data?.session
        if (updatedSession) {
          setActiveSession(updatedSession)
          const remaining = Math.max(
            0,
            updatedSession.targetDurationSeconds - (updatedSession.elapsedActiveSeconds || 0)
          )
          setTimeLeft(remaining)
          setIsRunning(!updatedSession.isPaused && remaining > 0)
        } else {
          setIsRunning((prev) => !prev)
        }
      } catch (err) {
        setPageError(getApiErrorMessage(err, 'Unable to update focus timer state.'))
      } finally {
        setIsMutating(false)
      }
      return
    }

    if (
      !requireAuthOrPrompt({
        type: 'START_FOCUS',
        route: '/focus',
        label: 'start and save a focus session'
      })
    ) {
      return
    }

    // Start a real persisted FocusSession on the server
    setIsMutating(true)
    try {
      const targetMinutes =
        selectedPreset.id === 'custom' ? customMinutes : selectedPreset.durationMinutes
      const response = await focusApi.start({
        label: sessionLabel.trim() || 'Deep Work',
        mode: selectedPreset.id,
        targetMinutes,
        taskId: selectedTaskId || null
      })
      const createdSession = response.data?.data?.session
      if (createdSession) {
        setActiveSession(createdSession)
        setTimeLeft(createdSession.targetDurationSeconds)
        setIsRunning(true)
      }
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Unable to start focus session.'))
    } finally {
      setIsMutating(false)
    }
  }

  // Stop / Abandon active session
  const handleStopCancel = async () => {
    if (isMutating) return
    setPageError('')

    if (isBreakMode) {
      setIsBreakMode(false)
      setIsRunning(false)
      setTimeLeft(selectedPreset.durationMinutes * 60)
      return
    }

    if (!activeSession) {
      setIsRunning(false)
      setTimeLeft(initialDurationSeconds)
      return
    }

    setIsMutating(true)
    try {
      await focusApi.cancel(activeSession.id)
      setIsRunning(false)
      setActiveSession(null)
      setIsCompletionModalOpen(false)
      const resetSecs =
        selectedPreset.id === 'custom'
          ? customMinutes * 60
          : selectedPreset.durationMinutes * 60
      setTimeLeft(resetSecs)
      await hydrateFromServer()
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Unable to cancel focus session.'))
    } finally {
      setIsMutating(false)
    }
  }

  const handleOpenFinishModal = () => {
    setModalError('')
    setIsRunning(false)
    setIsCompletionModalOpen(true)
  }

  // Complete & Persist Focus Session on Server
  const handleCompleteSession = async () => {
    if (!activeSession || isMutating) return
    setIsMutating(true)
    setModalError('')
    setPageError('')

    const elapsedSeconds = Math.max(0, initialDurationSeconds - timeLeft)

    try {
      const response = await focusApi.complete(activeSession.id, {
        elapsedSeconds,
        label: sessionLabel.trim() || activeSession.label
      })
      const xpDelta = response.data?.data?.xpDelta ?? 0
      setLastXpEarned(xpDelta)
      setIsCompletionModalOpen(false)
      setActiveSession(null)
      setIsRunning(false)
      if (savedPrefs.autoStartBreaks) {
        const shortBrk = breakPresets[0]
        setIsBreakMode(true)
        setTimeLeft(shortBrk.durationMinutes * 60)
        setIsRunning(true)
      } else {
        const resetSecs =
          selectedPreset.id === 'custom'
            ? customMinutes * 60
            : selectedPreset.durationMinutes * 60
        setTimeLeft(resetSecs)
      }
      await hydrateFromServer()
    } catch (err) {
      setModalError(getApiErrorMessage(err, 'Unable to complete focus session.'))
    } finally {
      setIsMutating(false)
    }
  }

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }

  const totalSeconds = initialDurationSeconds > 0 ? initialDurationSeconds : 1
  const elapsedSecondsDisplay = Math.max(0, totalSeconds - timeLeft)
  const progressRatio = Math.max(0, Math.min(1, elapsedSecondsDisplay / totalSeconds))
  const progressPercentage = Math.round(progressRatio * 100)

  const circleRadius = 115
  const strokeWidth = 8
  const circumference = 2 * Math.PI * circleRadius
  const strokeDashoffset = circumference - progressRatio * circumference

  const goalProgressPercentage = Math.min(
    100,
    Math.round((stats.todayMinutes / Math.max(1, stats.targetMinutes)) * 100)
  )

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-12 animate-in fade-in duration-150">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider bg-[var(--bg-cream)] border border-[var(--border-default)] px-2.5 py-0.5 rounded-full">
              Pomodoro Engine
            </span>
            <span className="text-xs text-[var(--text-muted)]">Server-Verified Sessions</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">Focus Mode</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Give this moment your full attention. Make room for deep work.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled(!soundEnabled)}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer self-start sm:self-auto ${
            soundEnabled
              ? 'bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-primary)] hover:text-[var(--text-primary)]'
              : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
          }`}
        >
          {soundEnabled ? (
            <>
              <Volume2 className="w-4 h-4 text-[var(--text-primary)]" />
              <span>Chime: Active</span>
            </>
          ) : (
            <>
              <VolumeX className="w-4 h-4 text-[var(--text-muted)]" />
              <span>Chime: Muted</span>
            </>
          )}
        </button>
      </div>

      {/* Error & XP Banners */}
      {pageError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-primary)]" />
            <span>{pageError}</span>
          </div>
          <Button variant="ghost" size="xs" onClick={hydrateFromServer}>
            Retry
          </Button>
        </div>
      )}

      {lastXpEarned !== null && (
        <div className="p-3.5 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
            <span>
              Well spent.{' '}
              {lastXpEarned > 0
                ? `+${lastXpEarned} XP awarded (${stats.todayXpEarned}/${stats.dailyXpCap} daily focus XP).`
                : 'Daily focus XP cap reached or session under 5 minutes.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLastXpEarned(null)}
            className="text-[var(--text-primary)] hover:text-[var(--text-primary)] text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Today's Focus Statistics KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="Today's Focus"
          value={`${stats.todayMinutes}m`}
          subtitle="Total verified deep work"
          icon={Clock}
          iconColor="text-[var(--text-primary)]"
        />
        <StatCard
          title="Completed Sessions"
          value={stats.todaySessionsCount}
          subtitle="Blocks logged today"
          icon={CheckCircle2}
          iconColor="text-[var(--text-primary)]"
        />
        <StatCard
          title="Daily Target"
          value={`${goalProgressPercentage}%`}
          subtitle={`${stats.todayMinutes}m of ${stats.targetMinutes}m goal`}
          icon={Target}
          iconColor="text-[var(--text-primary)]"
          change={goalProgressPercentage >= 100 ? 'Achieved' : 'In Progress'}
          changeType={goalProgressPercentage >= 100 ? 'positive' : 'neutral'}
        />
        <StatCard
          title="Focus Streak"
          value={`${stats.focusStreak}d`}
          subtitle="Consecutive active days"
          icon={Flame}
          iconColor="text-[var(--text-primary)]"
        />
      </div>

      {/* Daily Target Progress Bar Card */}
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
            <span className="text-[var(--text-primary)]">Daily Study Target Completion</span>
            <span className="text-[var(--text-primary)] font-bold font-mono tabular-nums">
              {stats.todayMinutes} / {stats.targetMinutes} mins
            </span>
          </div>
          <ProgressBar value={goalProgressPercentage} max={100} />
        </div>
      </Card>

      {/* 3. Preset Duration Selector */}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        {PRESETS.map((preset) => {
          const PresetIcon = preset.icon
          const isSelected = !isBreakMode && selectedPreset.id === preset.id
          const displayLabel =
            preset.id === 'custom'
              ? `Custom (${customMinutes}m)`
              : `${preset.label} (${preset.durationMinutes}m)`

          return (
            <button
              key={preset.id}
              type="button"
              disabled={Boolean(activeSession)}
              onClick={() => handleSelectPreset(preset)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                isSelected
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
                  : 'bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-active)]'
              }`}
            >
              <PresetIcon className={`w-3.5 h-3.5 ${isSelected ? 'text-[var(--accent-primary-text)]' : 'text-[var(--text-secondary)]'}`} />
              <span>{displayLabel}</span>
            </button>
          )
        })}

        {breakPresets.map((brk) => (
          <button
            key={brk.id}
            type="button"
            disabled={Boolean(activeSession)}
            onClick={() => handleStartBreak(brk)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-default)] transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Coffee className="w-3.5 h-3.5 text-[var(--text-primary)]" />
            <span>{brk.label} ({brk.durationMinutes}m)</span>
          </button>
        ))}
      </div>

      {/* 4. Main Focus Timer Card */}
      <Card className="p-6 sm:p-10 text-center relative overflow-hidden">
        <div className="max-w-md mx-auto mb-6 space-y-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              Focus Block Objective
            </label>
            <input
              type="text"
              value={sessionLabel}
              onChange={(e) => setSessionLabel(e.target.value)}
              placeholder="e.g. Chapter 4 Virtual Memory proofs..."
              className="w-full text-center bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-default)] transition-colors"
            />
          </div>

          {!activeSession && pendingTasks.length > 0 && (
            <div>
              <select
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)] cursor-pointer"
              >
                <option value="">Optional: Link a pending planner task</option>
                {pendingTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Circular SVG Timer Dial */}
        <div className="relative w-72 h-72 sm:w-80 sm:h-80 mx-auto flex items-center justify-center">
          <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 260 260">
            <circle
              cx="130"
              cy="130"
              r={circleRadius}
              stroke="currentColor"
              strokeWidth={strokeWidth}
              fill="transparent"
              className="text-[var(--text-secondary)]"
            />
            <circle
              cx="130"
              cy="130"
              r={circleRadius}
              stroke="currentColor"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
              className="text-[var(--text-primary)] transition-all duration-1000 ease-linear"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] bg-[var(--bg-cream)] px-2.5 py-0.5 rounded-full border border-[var(--border-default)] mb-2">
              {isBreakMode ? 'Rest Break' : activeSession ? 'Persisted Session' : selectedPreset.label}
            </span>

            <span className="font-mono tabular-nums text-5xl sm:text-6xl font-black text-[var(--text-primary)] tracking-tight">
              {formatTime(timeLeft)}
            </span>

            <div className="flex items-center gap-1.5 mt-2">
              <span
                className={`w-2 h-2 rounded-full ${
                  isRunning
                    ? 'bg-[var(--accent-primary)] animate-pulse'
                    : activeSession
                    ? 'bg-[var(--decor-tan)]'
                    : 'bg-[var(--bg-secondary)]'
                }`}
              />
              <span className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">
                {isRunning
                  ? isBreakMode
                    ? 'On Break'
                    : 'Focusing'
                  : activeSession
                  ? 'Paused'
                  : 'Ready'}
              </span>
            </div>

            <span className="text-[11px] text-[var(--text-muted)] font-medium mt-1 font-mono tabular-nums">
              {progressPercentage}% elapsed ({Math.floor(elapsedSecondsDisplay / 60)}m done)
            </span>
          </div>
        </div>

        {/* 5. Timer Action Controls */}
        <div className="flex items-center justify-center gap-3 sm:gap-4 mt-8 flex-wrap">
          <Button
            variant="secondary"
            size="md"
            icon={activeSession ? XCircle : RotateCcw}
            onClick={handleStopCancel}
            disabled={isMutating || (!activeSession && !isBreakMode && timeLeft === initialDurationSeconds)}
          >
            {activeSession ? 'Stop & Discard' : isBreakMode ? 'End Break' : 'Reset'}
          </Button>

          <Button
            variant="primary"
            size="lg"
            icon={isRunning ? Pause : Play}
            onClick={handleStartPause}
            disabled={isMutating}
            className="px-8 text-sm font-bold"
          >
            {isMutating
              ? 'Starting...'
              : isRunning
              ? 'Pause'
              : activeSession
              ? 'Resume'
              : 'Start Focus'}
          </Button>

          {activeSession && !isBreakMode && (
            <Button
              variant="outline"
              size="md"
              icon={Check}
              onClick={handleOpenFinishModal}
              disabled={isMutating}
              className="border-[var(--border-default)] text-[var(--text-primary)] hover:bg-[var(--bg-cream)]"
            >
              Complete Session
            </Button>
          )}
        </div>
      </Card>

      {/* 6. Recent Focus Sessions */}
      <div className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)] tracking-tight">Recent Focus Sessions</h2>
          <p className="text-xs text-[var(--text-secondary)]">Persisted deep work blocks stored in MongoDB</p>
        </div>

        {isLoading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-[var(--text-secondary)] text-xs">
            <Loader2 className="w-5 h-5 animate-spin text-[var(--text-primary)]" />
            <span>Loading session history...</span>
          </div>
        ) : recentSessions.length > 0 ? (
          <div className="space-y-2.5">
            {recentSessions.map((session) => (
              <Card
                key={session.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5">
                  <div className="p-2 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] text-[var(--text-primary)] shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-[var(--text-primary)] text-sm tracking-tight">{session.label}</h3>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-[var(--text-secondary)] flex-wrap font-mono tabular-nums">
                      <span className="capitalize text-[var(--text-primary)] font-sans font-medium">
                        {session.mode.replace('_', ' ')}
                      </span>
                      <span>•</span>
                      <span>{session.localDate}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-auto">
                  <Badge variant="emerald" size="sm">
                    {session.actualFocusMinutes} mins
                  </Badge>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Clock}
            title="No focus sessions logged yet"
            description="Start the timer above to record your first verified deep work session."
            actionLabel="Start 25m Focus"
            onAction={() => handleSelectPreset(PRESETS[0])}
          />
        )}
      </div>

      {/* 7. SESSION COMPLETION MODAL */}
      <Modal
        isOpen={isCompletionModalOpen}
        onClose={() => setIsCompletionModalOpen(false)}
        title="Complete Focus Session"
        subtitle="Minimum 3 minutes required for server-verified completion."
      >
        <div className="space-y-4">
          {modalError && (
            <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-primary)]" />
              <span>{modalError}</span>
            </div>
          )}

          <div className="p-4 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] text-center">
            <span className="text-xs uppercase font-extrabold tracking-wider text-[var(--text-primary)]">Elapsed Time</span>
            <div className="text-3xl font-black text-[var(--text-primary)] mt-1 font-mono tabular-nums">
              {Math.floor(elapsedSecondsDisplay / 60)}m {elapsedSecondsDisplay % 60}s
            </div>
            <p className="text-xs text-[var(--text-primary)] mt-1">
              XP is calculated and capped by the server upon saving.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
              Session Objective / Subject
            </label>
            <input
              type="text"
              value={sessionLabel}
              onChange={(e) => setSessionLabel(e.target.value)}
              placeholder="e.g. LeetCode Trees & Graphs"
              className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
            />
          </div>

          <div className="pt-4 border-t border-[var(--border-default)] flex items-center justify-end gap-3">
            <Button variant="danger" size="sm" disabled={isMutating} onClick={handleStopCancel}>
              Discard Session
            </Button>
            <Button variant="primary" size="sm" disabled={isMutating} onClick={handleCompleteSession}>
              {isMutating ? 'Saving...' : 'Complete & Save'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* 8. CUSTOM DURATION MODAL */}
      <Modal
        isOpen={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        title="Custom Focus Duration"
        subtitle="Set a customized study block duration (3 to 180 minutes)."
      >
        <form onSubmit={handleSaveCustomDuration} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
              Duration (3 to 180 Minutes)
            </label>
            <input
              type="number"
              min="3"
              max="180"
              value={customMinutes}
              onChange={(e) => setCustomMinutes(e.target.value)}
              className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
            />
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[20, 45, 60, 90].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setCustomMinutes(mins)}
                className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  Number(customMinutes) === mins
                    ? 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-default)]'
                }`}
              >
                {mins}m
              </button>
            ))}
          </div>

          <div className="pt-4 border-t border-[var(--border-default)] flex items-center justify-end gap-3">
            <Button variant="ghost" size="sm" type="button" onClick={() => setIsCustomModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Set Duration
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default FocusMode
