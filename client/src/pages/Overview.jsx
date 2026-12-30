import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from 'recharts'
import {
  CheckCircle2,
  Circle,
  CalendarDays,
  ArrowRight,
  Play,
  Award,
  Trophy,
  Users,
  Flame,
  AlertCircle,
  Loader2
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { ProgressBar } from '../components/ui/ProgressBar.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { useGuestAuth } from '../hooks/useGuestAuth.js'
import {
  habitsApi,
  tasksApi,
  focusApi,
  analyticsApi,
  xpApi,
  getApiErrorMessage,
  achievementsApi,
  friendsApi,
  leaderboardApi
} from '../services/api.js'

const ChartTooltip = React.memo(({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div
      style={{
        backgroundColor: 'var(--chart-tooltip-bg)',
        borderColor: 'var(--chart-tooltip-border)',
        boxShadow: 'var(--shadow-card)'
      }}
      className="px-3 py-2 rounded-xl border text-xs space-y-1"
    >
      <p className="font-semibold text-[var(--text-primary)]">{label}</p>
      {payload.map((item) => (
        <div key={item.dataKey} className="flex items-center justify-between gap-4">
          <span className="text-[var(--text-secondary)]">{item.name}</span>
          <span className="font-semibold text-[var(--accent-primary)] tabular-nums">
            {item.value}%
          </span>
        </div>
      ))}
    </div>
  )
})

const ActivityRings = React.memo(({ habitPct = 0, taskPct = 0, focusPct = 0 }) => {
  const rings = [
    { r: 44, pct: habitPct, color: '#A58C69' },
    { r: 34, pct: taskPct, color: '#C4AE8D' },
    { r: 24, pct: focusPct, color: '#DED5C7' }
  ]
  return (
    <svg viewBox="0 0 112 112" className="w-24 h-24 shrink-0 -rotate-90" aria-hidden="true">
      {rings.map((ring) => {
        const c = 2 * Math.PI * ring.r
        const clamped = Math.min(100, Math.max(0, ring.pct))
        const offset = c - (clamped / 100) * c
        return (
          <g key={ring.r}>
            <circle
              cx="56"
              cy="56"
              r={ring.r}
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              className="text-[var(--bg-secondary)]"
            />
            <circle
              cx="56"
              cy="56"
              r={ring.r}
              fill="none"
              stroke={ring.color}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={c}
              strokeDashoffset={offset}
              className="transition-all duration-500 ease-out"
            />
          </g>
        )
      })}
    </svg>
  )
})

const WEEK_STRIP_DAYS = (() => {
  const now = new Date()
  const dayIdx = now.getDay() === 0 ? 6 : now.getDay() - 1
  const monday = new Date(now)
  monday.setDate(now.getDate() - dayIdx)
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(monday)
    dt.setDate(monday.getDate() + i)
    return {
      label: dt.toLocaleDateString('en-US', { weekday: 'short' }),
      dateNum: dt.getDate(),
      isToday: i === dayIdx
    }
  })
})()

const TODAY_FORMATTED = new Date().toLocaleDateString('en-US', {
  weekday: 'long',
  month: 'short',
  day: 'numeric'
})

export const Overview = () => {
  const { user: authUser, isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const { requireAuthOrPrompt } = useGuestAuth()
  const [loading, setLoading] = useState(true)
  const [habits, setHabits] = useState([])
  const [tasks, setTasks] = useState([])
  const [focusStats, setFocusStats] = useState({ todayMinutes: 0, todaySessions: 0 })
  const [analytics, setAnalytics] = useState(null)
  const [gamification, setGamification] = useState({
    xp: null,
    recentAchievements: [],
    unlockedCount: 0,
    totalAchievements: 0,
    friendsCount: 0,
    leaderboardPreview: [],
    currentUserRank: null
  })
  const [busyId, setBusyId] = useState(null)
  const [actionError, setActionError] = useState('')

  const loadOverview = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false)
      return
    }
    try {
      const [habRes, taskRes, focusRes, anaRes, xpRes, achRes, frRes, lbRes] =
        await Promise.all([
          habitsApi.list().catch(() => null),
          tasksApi.list().catch(() => null),
          focusApi.getStats().catch(() => null),
          analyticsApi.getSummary({ range: '7d' }).catch(() => null),
          xpApi.getSummary({ limit: 5 }).catch(() => null),
          achievementsApi.list().catch(() => null),
          friendsApi.list().catch(() => null),
          leaderboardApi.getWeekly({ scope: 'friends', limit: 3 }).catch(() => null)
        ])

      setHabits(habRes?.data?.data?.habits || [])
      setTasks(taskRes?.data?.data?.tasks || [])
      if (focusRes?.data?.data) setFocusStats(focusRes.data.data)
      if (anaRes?.data?.data) setAnalytics(anaRes.data.data)

      const achData = achRes?.data?.data
      const xpData = xpRes?.data?.data
      const fData = frRes?.data?.data
      const lbData = lbRes?.data?.data

      setGamification({
        xp: xpData || null,
        recentAchievements: achData?.recentUnlocks || [],
        unlockedCount: achData?.summary?.unlockedCount || 0,
        totalAchievements: achData?.summary?.totalAchievements || 0,
        friendsCount: fData?.counts?.friends || 0,
        leaderboardPreview: lbData?.entries || [],
        currentUserRank: lbData?.currentUserRank || null
      })
      if (xpData && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('eupresia:xp-updated', { detail: xpData }))
      }
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (isAuthLoading) return
    if (!isAuthenticated) {
      setHabits([])
      setTasks([])
      setFocusStats({ todayMinutes: 0, todaySessions: 0 })
      setAnalytics(null)
      setLoading(false)
      return
    }
    loadOverview()
  }, [isAuthLoading, isAuthenticated, loadOverview])

  const handleToggleHabit = async (habit) => {
    if (!requireAuthOrPrompt({ type: 'CREATE_HABIT', route: '/habits', label: 'track and save habits' })) {
      return
    }
    if (busyId) return
    setBusyId(habit.id)
    setActionError('')
    try {
      if (habit.completedToday) {
        await habitsApi.undoCheckIn(habit.id)
      } else {
        await habitsApi.checkIn(habit.id, habit.habitType === 'measurable' ? { actualValue: habit.targetValue } : {})
      }
      await loadOverview()
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to update habit check-in.'))
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleTask = async (task) => {
    if (!requireAuthOrPrompt({ type: 'CREATE_TASK', route: '/planner', label: 'manage and save tasks' })) {
      return
    }
    if (busyId) return
    setBusyId(task.id)
    setActionError('')
    try {
      if (task.status === 'completed') {
        await tasksApi.reopen(task.id)
      } else {
        await tasksApi.complete(task.id)
      }
      await loadOverview()
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Unable to update task status.'))
    } finally {
      setBusyId(null)
    }
  }

  const firstName = (authUser?.displayName || authUser?.username || 'Student').split(' ')[0]
  const todayFormatted = TODAY_FORMATTED

  const scheduledHabits = habits.filter((h) => h.status === 'active' && h.isScheduledToday !== false)
  const completedHabitsCount = scheduledHabits.filter((h) => h.completedToday).length
  const completedTasksCount = tasks.filter((t) => t.status === 'completed').length

  const todayMetrics = analytics?.today || null
  const habitPct = todayMetrics?.components?.habits?.score ?? 0
  const taskPct = todayMetrics?.components?.tasks?.score ?? 0
  const focusPct = todayMetrics?.components?.focus?.score ?? 0
  const todayScore = todayMetrics?.score ?? 0
  const chartData = analytics?.chartData || []

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-[var(--text-secondary)] gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)]" />
        <p className="text-sm font-medium">Getting things ready...</p>
      </div>
    )
  }

  return (
    <div className="space-y-8 pb-8">
      {/* 1. Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">{todayFormatted}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight mt-1">
            {isAuthenticated ? `Make today count, ${firstName}.` : 'Your day, at a glance.'}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            A little progress goes a long way.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Link to="/focus">
            <Button variant="primary" size="sm" icon={Play}>
              Start focus
            </Button>
          </Link>
          <Link to="/planner">
            <Button variant="secondary" size="sm" icon={CalendarDays}>
              Planner
            </Button>
          </Link>
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-active)] text-xs text-[var(--text-primary)] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-primary)]" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError('')}
            className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Hero Summary: Productivity Score + Activity Rings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 p-6 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <ActivityRings habitPct={habitPct} taskPct={taskPct} focusPct={focusPct} />
            <div>
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Today&apos;s Productivity Score
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-4xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
                  {todayScore}%
                </span>
                <Badge variant="emerald" size="sm">
                  0.50H + 0.30T + 0.20F
                </Badge>
              </div>
              <div className="flex items-center gap-4 mt-3 text-xs text-[var(--text-secondary)]">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#A58C69]" />
                  Habits {habitPct}%
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#C4AE8D]" />
                  Tasks {taskPct}%
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#DED5C7]" />
                  Focus {focusPct}%
                </span>
              </div>
            </div>
          </div>

          <div className="w-full sm:w-auto flex sm:flex-col gap-3 sm:text-right border-t sm:border-t-0 sm:border-l border-[var(--border-default)] pt-4 sm:pt-0 sm:pl-6">
            <div className="flex-1 sm:flex-none">
              <span className="text-[11px] text-[var(--text-muted)] block">Focus Today</span>
              <span className="text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {focusStats.todayMinutes || 0}m
              </span>
            </div>
            <div className="flex-1 sm:flex-none">
              <span className="text-[11px] text-[var(--text-muted)] block">Weekly XP</span>
              <span className="text-lg font-bold text-[var(--accent-primary)] tabular-nums">
                +{gamification.xp?.weeklyXp ?? 0}
              </span>
            </div>
          </div>
        </Card>

        {/* 7-Day Trend Chart */}
        <Card className="lg:col-span-5 p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">7-Day Trend</h2>
              <p className="text-xs text-[var(--text-secondary)]">Daily execution consistency</p>
            </div>
            <Link
              to="/analysis"
              className="text-xs font-medium text-[var(--text-primary)] hover:underline flex items-center gap-1"
            >
              Analysis <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="w-full h-36">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="refTrendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C4AE8D" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#F0EADF" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                  <XAxis
                    dataKey="day"
                    stroke="var(--chart-axis)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    stroke="var(--chart-axis)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name="Score"
                    stroke="var(--chart-primary)"
                    strokeWidth={2.2}
                    fill="url(#refTrendGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                Complete habits or tasks to build your 7-day trend.
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Compact Modular Calendar Strip */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">This Week</h2>
            <p className="text-xs text-[var(--text-secondary)]">Current week schedule</p>
          </div>
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 flex-1 max-w-md">
            {WEEK_STRIP_DAYS.map((d) => (
              <Link
                key={d.label}
                to="/planner"
                className={`py-2 px-1 rounded-2xl text-center transition-colors ${
                  d.isToday
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] font-semibold'
                    : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:bg-[var(--bg-cream)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="text-[10px] block uppercase">{d.label}</span>
                <span className="text-xs font-bold tabular-nums mt-0.5 block">{d.dateNum}</span>
              </Link>
            ))}
          </div>
        </div>
      </Card>

      {/* 3. Today's Habits & Today's Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Today's Habits */}
        <Card className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">Today&apos;s Habits</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {completedHabitsCount} of {scheduledHabits.length} completed
                </p>
              </div>
              <Link
                to="/habits"
                className="text-xs font-medium text-[var(--text-primary)] hover:underline flex items-center gap-1"
              >
                All Habits <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {scheduledHabits.length > 0 ? (
              <div className="divide-y divide-[var(--border-subtle)]">
                {scheduledHabits.slice(0, 5).map((habit) => (
                  <button
                    key={habit.id}
                    type="button"
                    disabled={busyId === habit.id}
                    onClick={() => handleToggleHabit(habit)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-secondary)]/45 px-2 -mx-2 rounded-xl transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {habit.completedToday ? (
                        <CheckCircle2 className="w-5 h-5 text-[var(--accent-primary)] shrink-0" />
                      ) : (
                        <Circle className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
                      )}
                      <span
                        className={`text-sm truncate ${
                          habit.completedToday
                            ? 'line-through text-[var(--text-muted)]'
                            : 'text-[var(--text-primary)] font-medium'
                        }`}
                      >
                        {habit.title}
                      </span>
                    </div>
                    <span className="text-xs text-[var(--text-secondary)] tabular-nums shrink-0 flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-[var(--decor-tan)]" />
                      {habit.currentStreak || 0}d
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)] py-6">
                Every good routine starts somewhere. Create your first habit.
              </p>
            )}
          </div>
        </Card>

        {/* Today's Tasks */}
        <Card className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">Planner Tasks</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {completedTasksCount} of {tasks.length} completed
                </p>
              </div>
              <Link
                to="/planner"
                className="text-xs font-medium text-[var(--text-primary)] hover:underline flex items-center gap-1"
              >
                Open Planner <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {tasks.length > 0 ? (
              <div className="divide-y divide-[var(--border-subtle)]">
                {tasks.slice(0, 5).map((task) => {
                  const done = task.status === 'completed'
                  return (
                    <button
                      key={task.id}
                      type="button"
                      disabled={busyId === task.id}
                      onClick={() => handleToggleTask(task)}
                      className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--bg-secondary)]/45 px-2 -mx-2 rounded-xl transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {done ? (
                          <CheckCircle2 className="w-5 h-5 text-[var(--text-primary)] shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-[var(--text-muted)] shrink-0" />
                        )}
                        <span
                          className={`text-sm truncate ${
                            done
                              ? 'line-through text-[var(--text-muted)]'
                              : 'text-[var(--text-primary)] font-medium'
                          }`}
                        >
                          {task.title}
                        </span>
                      </div>
                      <Badge
                        variant={
                          task.priority === 'high'
                            ? 'rose'
                            : task.priority === 'medium'
                            ? 'amber'
                            : 'default'
                        }
                        size="sm"
                      >
                        {task.priority || 'medium'}
                      </Badge>
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)] py-6">
                Nothing planned just yet. Add one task to give your day direction.
              </p>
            )}
          </div>
        </Card>
      </div>

      {/* 4. Gamification & Social Snapshot */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[var(--accent-primary)]" />
                Level & XP
              </span>
              <Badge variant="emerald" size="sm">
                Lv.{gamification.xp?.level || 1}
              </Badge>
            </div>
            <p className="text-2xl font-bold text-[var(--text-primary)] tabular-nums">
              {(gamification.xp?.totalXp ?? 0).toLocaleString()} XP
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-1 mb-3">
              {gamification.xp?.xpToNextLevel ?? 200} XP to Level {(gamification.xp?.level || 1) + 1}
            </p>
            <ProgressBar value={gamification.xp?.progressPercentage ?? 0} height="h-1.5" />
          </div>
          <Link
            to="/achievements"
            className="mt-4 pt-3 border-t border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:underline flex items-center justify-between"
          >
            <span>{gamification.unlockedCount}/{gamification.totalAchievements} Badges</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[var(--decor-tan)]" />
                Recent Achievements
              </span>
            </div>
            {gamification.recentAchievements.length > 0 ? (
              <div className="space-y-2">
                {gamification.recentAchievements.slice(0, 3).map((ach) => (
                  <div key={ach.key} className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-primary)] truncate">{ach.title}</span>
                    <span className="text-[var(--accent-primary)] font-semibold tabular-nums shrink-0">
                      +{ach.xpAwarded} XP
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)] py-3">
                Complete habits or tasks to unlock your first badge.
              </p>
            )}
          </div>
          <Link
            to="/achievements"
            className="mt-4 pt-3 border-t border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:underline flex items-center justify-between"
          >
            <span>View Gallery</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Card>

        <Card className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[var(--text-primary)]" />
                Weekly Rank
              </span>
              {gamification.currentUserRank && (
                <Badge variant="blue" size="sm">
                  #{gamification.currentUserRank}
                </Badge>
              )}
            </div>
            {gamification.leaderboardPreview.length > 0 ? (
              <div className="space-y-2">
                {gamification.leaderboardPreview.slice(0, 3).map((entry) => (
                  <div key={entry.userId} className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-primary)] font-medium truncate">
                      #{entry.rank} {entry.displayName}
                    </span>
                    <span className="text-[var(--accent-primary)] font-semibold tabular-nums shrink-0">
                      +{entry.weeklyXp} XP
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)] py-3">
                {gamification.friendsCount} friends connected
              </p>
            )}
          </div>
          <Link
            to="/friends"
            className="mt-4 pt-3 border-t border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:underline flex items-center justify-between"
          >
            <span>Friends & Leaderboard</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </Card>
      </div>
    </div>
  )
}

export default Overview
