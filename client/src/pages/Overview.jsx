import React, { useState, useMemo } from 'react'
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
  Flame,
  Timer,
  CalendarDays,
  ArrowRight,
  TrendingUp,
  Play,
  Target,
  BarChart3,
  Activity,
  Award,
  Clock,
  Sparkles
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { ProgressBar } from '../components/ui/ProgressBar.jsx'
import {
  mockUser,
  mockHabits,
  mockTasks,
  mockFocusSummary,
  mockWeeklyAnalytics
} from '../data/mockData.js'

// Custom Dark Recharts Tooltip declared at module scope for purity
const CustomChartTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="p-3 rounded-xl bg-slate-950/95 border border-slate-800 shadow-xl text-xs space-y-1">
        <p className="font-bold text-white mb-1">{label} (Week 10)</p>
        {payload.map((item) => (
          <div key={item.dataKey} className="flex items-center justify-between gap-4">
            <span className="text-slate-400 capitalize">{item.name}:</span>
            <span className="font-bold text-emerald-400">
              {item.value} {item.dataKey === 'focusMinutes' ? 'mins' : '%'}
            </span>
          </div>
        ))}
      </div>
    )
  }
  return null
}

// Quick navigation modules list
const QUICK_NAV_MODULES = [
  {
    title: 'Habits',
    desc: '5 active daily routines',
    path: '/habits',
    icon: Flame,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10 border-emerald-500/20'
  },
  {
    title: 'Planner',
    desc: 'Coursework & deadlines',
    path: '/planner',
    icon: CalendarDays,
    color: 'text-blue-400',
    bg: 'bg-blue-500/10 border-blue-500/20'
  },
  {
    title: 'Focus Mode',
    desc: 'Pomodoro timer (25m/50m)',
    path: '/focus',
    icon: Timer,
    color: 'text-purple-400',
    bg: 'bg-purple-500/10 border-purple-500/20'
  },
  {
    title: 'Analysis',
    desc: 'Score breakdown & reports',
    path: '/analysis',
    icon: BarChart3,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10 border-amber-500/20'
  },
  {
    title: 'Yearly Activity',
    desc: '365-day consistency grid',
    path: '/yearly',
    icon: Activity,
    color: 'text-teal-400',
    bg: 'bg-teal-500/10 border-teal-500/20'
  },
  {
    title: 'Achievements',
    desc: `Level ${mockUser.level} • 5 of 8 unlocked`,
    path: '/achievements',
    icon: Award,
    color: 'text-indigo-400',
    bg: 'bg-indigo-500/10 border-indigo-500/20'
  }
]

export const Overview = () => {
  // Local state for interactive check-ins
  const [habits, setHabits] = useState(mockHabits)
  const [tasks, setTasks] = useState(
    mockTasks.filter((t) => t.scheduledDate === '2026-11-06')
  )

  const toggleHabit = (id) => {
    setHabits((prev) =>
      prev.map((h) =>
        h.id === id ? { ...h, completedToday: !h.completedToday } : h
      )
    )
  }

  const toggleTask = (id) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, status: t.status === 'completed' ? 'pending' : 'completed' }
          : t
      )
    )
  }

  const completedHabitsCount = habits.filter((h) => h.completedToday).length
  const completedTasksCount = tasks.filter((t) => t.status === 'completed').length

  // Recalculate dynamic Productivity Score using standard formula: 0.50H + 0.30T + 0.20F
  const computedMetrics = useMemo(() => {
    // Habit Consistency %
    const hRate = habits.length > 0 ? (completedHabitsCount / habits.length) * 100 : 0
    // Task Completion %
    const tRate = tasks.length > 0 ? (completedTasksCount / tasks.length) * 100 : 0
    // Focus Target % (165m of 200m target = 82.5%)
    const fRate = Math.min(
      100,
      (mockFocusSummary.todayMinutes / mockFocusSummary.targetMinutes) * 100
    )

    // Formula: 0.50H + 0.30T + 0.20F
    const score = Math.round(0.5 * hRate + 0.3 * tRate + 0.2 * fRate)

    return {
      score,
      habitScore: Math.round(hRate),
      taskScore: Math.round(tRate),
      focusScore: Math.round(fRate)
    }
  }, [completedHabitsCount, habits.length, completedTasksCount, tasks.length])

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12 animate-in fade-in duration-200">
      {/* =========================================================================
          A. WELCOME HEADER
      ========================================================================= */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-xs uppercase tracking-wider text-emerald-400 font-bold">
              Welcome back, {mockUser.displayName.split(' ')[0]}
            </span>
            <span className="text-slate-600">•</span>
            <span className="text-xs text-slate-400">Friday, Nov 06, 2026</span>
            <span className="text-slate-600">•</span>
            <Badge variant="emerald" size="sm">Term Week 10</Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Consistency Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Turn your daily study intentions into consistent execution. Plan, focus, and track your momentum.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <Link to="/focus">
            <Button variant="primary" size="sm" icon={Play}>
              Start Focus Session
            </Button>
          </Link>
          <Link to="/planner">
            <Button variant="secondary" size="sm" icon={CalendarDays}>
              View Planner
            </Button>
          </Link>
          <Link to="/habits">
            <Button variant="outline" size="sm">
              Manage Habits
            </Button>
          </Link>
        </div>
      </div>

      {/* =========================================================================
          B. PRODUCTIVITY OVERVIEW (FORMULA SCORE GAUGE + KPI CARDS)
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Productivity Score Detailed Card */}
        <Card className="lg:col-span-1 flex flex-col justify-between bg-gradient-to-br from-slate-900/90 via-slate-900 to-emerald-950/20 border-emerald-500/30 shadow-lg">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Today&apos;s Productivity Score
              </span>
              <Badge variant="emerald">
                {computedMetrics.score >= 80 ? 'Consistent' : 'In Progress'}
              </Badge>
            </div>

            <div className="flex items-baseline gap-2 mb-1">
              <span className="text-5xl font-black text-white tracking-tight">
                {computedMetrics.score}
              </span>
              <span className="text-lg text-slate-400 font-semibold">/ 100</span>
            </div>
            <p className="text-xs text-slate-400 mb-5">
              Calculated via <code className="text-emerald-400 font-mono text-[11px]">0.50H + 0.30T + 0.20F</code>
            </p>

            {/* Component Formula Breakdown */}
            <div className="space-y-3 pt-3 border-t border-slate-800/80">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300 font-medium">50% Habit Consistency (H)</span>
                  <span className="text-emerald-400 font-bold">{computedMetrics.habitScore}%</span>
                </div>
                <ProgressBar value={computedMetrics.habitScore} color="bg-emerald-500" />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300 font-medium">30% Task Completion (T)</span>
                  <span className="text-blue-400 font-bold">{computedMetrics.taskScore}%</span>
                </div>
                <ProgressBar value={computedMetrics.taskScore} color="bg-blue-500" />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-300 font-medium">20% Focus Target (F)</span>
                  <span className="text-amber-400 font-bold">{computedMetrics.focusScore}%</span>
                </div>
                <ProgressBar value={computedMetrics.focusScore} color="bg-amber-500" />
              </div>
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
              <TrendingUp className="w-4 h-4" />
              +6% vs last week
            </span>
            <Link to="/analysis" className="hover:text-white underline">
              Inspect analysis
            </Link>
          </div>
        </Card>

        {/* 4 Summary Stat Cards */}
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-2 gap-4">
          {/* Habits Done */}
          <Card hoverEffect className="p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Habits Done</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold text-white">
                {completedHabitsCount}{' '}
                <span className="text-sm font-normal text-slate-400">/ {habits.length}</span>
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {habits.length - completedHabitsCount} habits remaining for today
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800">
              <ProgressBar value={completedHabitsCount} max={habits.length} color="bg-emerald-500" />
            </div>
          </Card>

          {/* Tasks Due Today */}
          <Card hoverEffect className="p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Tasks Due Today</span>
                <CalendarDays className="w-4 h-4 text-blue-400" />
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold text-white">
                {completedTasksCount}{' '}
                <span className="text-sm font-normal text-slate-400">/ {tasks.length}</span>
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                1 urgent task due by 18:00
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800">
              <ProgressBar value={completedTasksCount} max={tasks.length} color="bg-blue-500" />
            </div>
          </Card>

          {/* Focus Minutes */}
          <Card hoverEffect className="p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Focus Time</span>
                <Timer className="w-4 h-4 text-amber-400" />
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold text-white">
                {mockFocusSummary.todayMinutes}m{' '}
                <span className="text-sm font-normal text-slate-400">/ {mockFocusSummary.targetMinutes}m</span>
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                {mockFocusSummary.sessionsCompleted} completed focus blocks
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800">
              <ProgressBar
                value={mockFocusSummary.todayMinutes}
                max={mockFocusSummary.targetMinutes}
                color="bg-amber-500"
              />
            </div>
          </Card>

          {/* Current Streak */}
          <Card hoverEffect className="p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider">Active Streaks</span>
                <Flame className="w-4 h-4 text-orange-400 fill-orange-400" />
              </div>
              <p className="text-2xl sm:text-3xl font-extrabold text-orange-400 flex items-center gap-1.5">
                28 Days
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Hydration (28d) • Coding (14d)
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-400 text-[11px]">Campus Rank:</span>
              <span className="text-purple-400 font-bold">Tier IV (#3)</span>
            </div>
          </Card>
        </div>
      </div>

      {/* =========================================================================
          C. TODAY'S HABITS & D. TODAY'S TASKS
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* C. Today's Habits Checklist */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">Today&apos;s Habits</h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-bold">
                {completedHabitsCount} / {habits.length}
              </span>
            </div>
            <Link
              to="/habits"
              className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1"
            >
              <span>View All Habits</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {habits.map((habit) => (
              <div
                key={habit.id}
                onClick={() => toggleHabit(habit.id)}
                className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer select-none transition-all ${
                  habit.completedToday
                    ? 'bg-slate-900/40 border-slate-800/60 opacity-80'
                    : 'bg-slate-900/90 border-slate-800 hover:border-slate-700 shadow-sm'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    aria-label={`Toggle habit ${habit.title}`}
                    className="text-emerald-400 hover:scale-105 transition-transform shrink-0"
                  >
                    {habit.completedToday ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 fill-emerald-500/10" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-600 hover:text-emerald-400" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`text-xs sm:text-sm font-semibold truncate transition-all ${
                        habit.completedToday ? 'line-through text-slate-400' : 'text-slate-100'
                      }`}
                    >
                      {habit.title}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                      <span className="capitalize text-slate-400 font-medium">
                        {habit.category}
                      </span>
                      <span>•</span>
                      <span>Target: {habit.targetValue} {habit.targetUnit}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-orange-500/10 text-orange-400 text-xs font-bold border border-orange-500/20 shrink-0 ml-2">
                  <Flame className="w-3.5 h-3.5 fill-orange-400" />
                  <span>{habit.streak}d</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* D. Today's Tasks List */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">Today&apos;s Tasks</h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-bold">
                {completedTasksCount} / {tasks.length}
              </span>
            </div>
            <Link
              to="/planner"
              className="text-xs text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1"
            >
              <span>Open Planner</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {tasks.map((task) => (
              <div
                key={task.id}
                onClick={() => toggleTask(task.id)}
                className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer select-none transition-all ${
                  task.status === 'completed'
                    ? 'bg-slate-900/40 border-slate-800/60 opacity-80'
                    : 'bg-slate-900/90 border-slate-800 hover:border-slate-700 shadow-sm'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    aria-label={`Toggle task ${task.title}`}
                    className="text-blue-400 shrink-0"
                  >
                    {task.status === 'completed' ? (
                      <CheckCircle2 className="w-5 h-5 text-blue-400 fill-blue-500/10" />
                    ) : (
                      <Circle className="w-5 h-5 text-slate-600 hover:text-blue-400" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p
                      className={`text-xs sm:text-sm font-semibold truncate ${
                        task.status === 'completed' ? 'line-through text-slate-400' : 'text-slate-100'
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                      {task.dueTime && (
                        <span className="text-amber-400 font-medium">
                          Due {task.dueTime}
                        </span>
                      )}
                      {task.linkedGoal && (
                        <>
                          <span>•</span>
                          <span className="text-slate-400 truncate flex items-center gap-1">
                            <Target className="w-3 h-3" />
                            {task.linkedGoal}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <Badge
                  variant={
                    task.priority === 'urgent_important'
                      ? 'rose'
                      : task.priority === 'high'
                      ? 'amber'
                      : 'default'
                  }
                  size="sm"
                  className="shrink-0 ml-2"
                >
                  {task.priority === 'urgent_important' ? 'Urgent' : task.priority}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* =========================================================================
          E. FOCUS SUMMARY & F. WEEKLY PRODUCTIVITY TREND
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* E. Focus Summary Card */}
        <Card className="lg:col-span-1 p-5 bg-slate-900 border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm">Focus Summary</h3>
                  <p className="text-[11px] text-slate-400">Today&apos;s deep work blocks</p>
                </div>
              </div>
              <Badge variant="amber" size="sm">
                {mockFocusSummary.sessionsCompleted} Sessions
              </Badge>
            </div>

            {/* Target Progress */}
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 mb-4">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-300 font-medium">Daily Target</span>
                <span className="text-amber-400 font-bold">
                  {mockFocusSummary.todayMinutes} / {mockFocusSummary.targetMinutes} mins
                </span>
              </div>
              <ProgressBar
                value={mockFocusSummary.todayMinutes}
                max={mockFocusSummary.targetMinutes}
                color="bg-amber-500"
              />
            </div>

            {/* Recent Sessions */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Recent Sessions
              </span>
              {mockFocusSummary.recentSessions.slice(0, 3).map((s) => (
                <div
                  key={s.id}
                  className="p-2.5 rounded-lg bg-slate-950/40 border border-slate-800/60 flex items-center justify-between text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <p className="text-slate-200 font-medium truncate">{s.label}</p>
                    <span className="text-[10px] text-slate-400">{s.timeAgo}</span>
                  </div>
                  <Badge variant="default" size="sm" className="shrink-0 font-mono">
                    {s.durationMinutes}m
                  </Badge>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-800 flex items-center justify-between">
            <Link to="/focus" className="w-full">
              <Button variant="primary" size="sm" icon={Play} className="w-full">
                Start Next Focus Session
              </Button>
            </Link>
          </div>
        </Card>

        {/* F. Weekly Productivity Trend (Recharts Area) */}
        <Card className="lg:col-span-2 p-5 bg-slate-900 border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                  7-Day Productivity Trend
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Consistent performance across Term Week 10
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  Score (0–100)
                </span>
                <span className="text-slate-400">Weekly Avg: 84%</span>
              </div>
            </div>

            {/* Recharts Container */}
            <div className="w-full h-48 sm:h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={mockWeeklyAnalytics}
                  margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="scoreTrendGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                  <XAxis
                    dataKey="day"
                    stroke="#64748B"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    domain={[60, 100]}
                    stroke="#64748B"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip content={<CustomChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="score"
                    name="Productivity Score"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    fill="url(#scoreTrendGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Sample telemetry visualization</span>
            <Link to="/analysis" className="text-emerald-400 hover:underline flex items-center gap-1">
              Full Analytics Report <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </Card>
      </div>

      {/* =========================================================================
          G. QUICK NAVIGATION TO CORE MODULES
      ========================================================================= */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            Quick Navigation
          </h2>
          <span className="text-xs text-slate-400">Student OS Core Modules</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {QUICK_NAV_MODULES.map((mod) => {
            const Icon = mod.icon
            return (
              <Link key={mod.title} to={mod.path} className="group">
                <Card className="p-3.5 bg-slate-900 border-slate-800 hover:border-slate-700 transition-all h-full flex flex-col justify-between group-hover:scale-[1.02]">
                  <div>
                    <div className={`w-8 h-8 rounded-lg ${mod.bg} flex items-center justify-center ${mod.color} mb-2`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <h3 className="font-bold text-white text-xs group-hover:text-emerald-400 transition-colors">
                      {mod.title}
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{mod.desc}</p>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400 group-hover:text-emerald-400">
                    <span>Open</span>
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default Overview
