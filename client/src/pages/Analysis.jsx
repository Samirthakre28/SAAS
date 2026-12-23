import React, { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts'
import {
  TrendingUp,
  CheckCircle2,
  Clock,
  Target,
  AlertCircle,
  Loader2,
  BarChart3
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Button } from '../components/ui/Button.jsx'
import { StatCard } from '../components/ui/StatCard.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { analyticsApi, getApiErrorMessage } from '../services/api.js'
import { useAuth } from '../hooks/useAuth.js'
import { useGuestAuth } from '../hooks/useGuestAuth.js'

const CustomChartTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] shadow-xl text-xs space-y-1">
        <p className="font-bold text-[var(--text-primary)] mb-1.5 font-mono tabular-nums">{label}</p>
        {payload.map((item) => (
          <div key={item.dataKey} className="flex items-center justify-between gap-4">
            <span className="text-[var(--text-secondary)] capitalize">{item.name}:</span>
            <span className="font-bold text-[var(--text-primary)] font-mono tabular-nums" style={{ color: item.color }}>
              {item.value} {item.dataKey === 'focusMinutes' ? 'mins' : '%'}
            </span>
          </div>
        ))}
      </div>
    )
  }
  return null
}

export const Analysis = () => {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const { openLoginPrompt } = useGuestAuth()
  const [timeRange, setTimeRange] = useState('7d')
  const [summary, setSummary] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [premiumRequired, setPremiumRequired] = useState(false)

  const fetchSummary = useCallback(async () => {
    setError('')
    setPremiumRequired(false)
    try {
      const response = await analyticsApi.getSummary({ range: timeRange })
      setSummary(response.data?.data || null)
    } catch (err) {
      if (err?.response?.status === 403) {
        setPremiumRequired(true)
      }
      setError(getApiErrorMessage(err, 'Failed to load productivity analytics.'))
    } finally {
      setIsLoading(false)
    }
  }, [timeRange])

  useEffect(() => {
    if (isAuthLoading) return
    if (!isAuthenticated) {
      setSummary(null)
      setError('')
      setPremiumRequired(false)
      setIsLoading(false)
      return
    }
    let isMounted = true
    const load = async () => {
      try {
        const response = await analyticsApi.getSummary({ range: timeRange })
        if (!isMounted) return
        setSummary(response.data?.data || null)
        setError('')
        setPremiumRequired(false)
      } catch (err) {
        if (!isMounted) return
        if (err?.response?.status === 403) {
          setPremiumRequired(true)
        }
        setError(getApiErrorMessage(err, 'Failed to load productivity analytics.'))
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }
    load()
    return () => {
      isMounted = false
    }
  }, [timeRange, isAuthLoading, isAuthenticated])

  const overallScore = summary?.overallScore ?? 0

  if (!isAuthLoading && !isAuthenticated) {
    return (
      <div className="space-y-6 pb-12">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Productivity Analysis
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Progress worth looking back on. Every day adds to the bigger picture.
          </p>
        </div>
        <EmptyState
          icon={BarChart3}
          title="Your effort, over time."
          description="Create an account to build your personal productivity history."
          actionLabel="Create account"
          onAction={() => openLoginPrompt({ type: 'VIEW_ANALYTICS', route: '/analysis', label: 'view personal analytics' })}
        />
      </div>
    )
  }
  const scoreGaugeRadius = 64
  const scoreGaugeCircumference = 2 * Math.PI * scoreGaugeRadius
  const scoreDashOffset = scoreGaugeCircumference - (overallScore / 100) * scoreGaugeCircumference

  const hComp = summary?.components?.habits
  const tComp = summary?.components?.tasks
  const fComp = summary?.components?.focus
  const chartData = summary?.chartData || []
  const domainBreakdown = summary?.domainBreakdown || []

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-150">
      {/* 1. Page Header & Date-Range Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="emerald" size="sm">Live Telemetry</Badge>
            {summary?.fromDate && (
              <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">
                {summary.fromDate} → {summary.toDate}
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">Analysis</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Real-time Productivity Score and multi-day execution metrics.
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] self-start sm:self-auto">
          {[
            { id: '7d', label: '7 Days' },
            { id: '30d', label: '30 Days' },
            { id: '90d', label: '90 Days' }
          ].map((period) => {
            const isActive = timeRange === period.id
            return (
              <button
                key={period.id}
                type="button"
                onClick={() => setTimeRange(period.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {period.label}
              </button>
            )
          })}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-2">
            {premiumRequired && (
              <>
                <Button variant="secondary" size="xs" onClick={() => setTimeRange('7d')}>
                  View 7 Days
                </Button>
                <Link to="/settings?tab=billing">
                  <Button variant="primary" size="xs">
                    Upgrade Pass
                  </Button>
                </Link>
              </>
            )}
            {!premiumRequired && (
              <Button variant="ghost" size="xs" onClick={fetchSummary}>
                Retry
              </Button>
            )}
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-[var(--text-secondary)]">
          <Loader2 className="w-7 h-7 animate-spin text-[var(--text-primary)]" />
          <p className="text-xs font-medium">Calculating your productivity analytics...</p>
        </div>
      ) : (
        <>
          {/* 2. Key Performance Indicators */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard
              title="Overall Productivity"
              value={`${overallScore}%`}
              subtitle={`vs previous ${timeRange}`}
              icon={TrendingUp}
              iconColor="text-[var(--text-primary)]"
              change={summary?.scoreDelta}
              changeType={summary?.scoreDelta?.startsWith('-') ? 'negative' : 'positive'}
            />
            <StatCard
              title="Habit Completion"
              value={`${summary?.habitRate ?? 0}%`}
              subtitle={summary?.eligibleHabits || '0 / 0 done'}
              icon={CheckCircle2}
              iconColor="text-[var(--text-primary)]"
              change={summary?.habitDelta}
              changeType={summary?.habitDelta?.startsWith('-') ? 'negative' : 'positive'}
            />
            <StatCard
              title="Task Completion"
              value={`${summary?.taskRate ?? 0}%`}
              subtitle={summary?.eligibleTasks || '0 / 0 done'}
              icon={Target}
              iconColor="text-[var(--text-primary)]"
              change={summary?.taskDelta}
              changeType={summary?.taskDelta?.startsWith('-') ? 'negative' : 'positive'}
            />
            <StatCard
              title="Total Focus Time"
              value={`${summary?.focusMinutes ?? 0}m`}
              subtitle={summary?.focusTimeAverage || '0m / day'}
              icon={Clock}
              iconColor="text-[var(--text-primary)]"
            />
          </div>

          {/* 3. Productivity Score Visualization */}
          <Card className="p-6 sm:p-8">
            <div className="flex flex-col lg:flex-row items-center justify-between gap-8 pb-6 border-b border-[var(--border-default)]">
              <div className="flex items-center gap-6">
                <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
                  <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 150 150">
                    <circle
                      cx="75"
                      cy="75"
                      r={scoreGaugeRadius}
                      stroke="currentColor"
                      strokeWidth="10"
                      fill="transparent"
                      className="text-[var(--text-secondary)]"
                    />
                    <circle
                      cx="75"
                      cy="75"
                      r={scoreGaugeRadius}
                      stroke="currentColor"
                      strokeWidth="10"
                      strokeDasharray={scoreGaugeCircumference}
                      strokeDashoffset={scoreDashOffset}
                      strokeLinecap="round"
                      fill="transparent"
                      className="text-[var(--text-primary)] transition-all duration-700 ease-out"
                    />
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-3xl font-black text-[var(--text-primary)] tracking-tight font-mono tabular-nums">
                      {overallScore}
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      / 100 Score
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="emerald">0.50H + 0.30T + 0.20F</Badge>
                    {summary?.redistributed && (
                      <Badge variant="amber" size="sm">Weights Redistributed</Badge>
                    )}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] tracking-tight">
                    Productivity Score: {overallScore}%
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-md leading-relaxed">
                    {summary?.isEmpty
                      ? 'No scheduled habits, tasks, or focus sessions recorded in this period yet.'
                      : summary?.redistributed
                      ? 'Empty components are excluded and their weights are dynamically redistributed across your active components.'
                      : 'Calculated using all three active components. Unscheduled and skipped habit days are excluded.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-4 w-full lg:w-auto text-center">
                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                  <span className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                    Habits ({Math.round((hComp?.effectiveWeight ?? 0.5) * 100)}%)
                  </span>
                  <p className="text-2xl font-black text-[var(--text-primary)] mt-0.5 font-mono tabular-nums">
                    {hComp?.active ? `${hComp.score}%` : '—'}
                  </p>
                  <span className="text-[10px] text-[var(--text-muted)] font-medium font-mono tabular-nums">
                    {hComp?.active ? `${hComp.completed}/${hComp.eligible}` : 'No data'}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                  <span className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                    Tasks ({Math.round((tComp?.effectiveWeight ?? 0.3) * 100)}%)
                  </span>
                  <p className="text-2xl font-black text-[var(--text-primary)] mt-0.5 font-mono tabular-nums">
                    {tComp?.active ? `${tComp.score}%` : '—'}
                  </p>
                  <span className="text-[10px] text-[var(--text-muted)] font-medium font-mono tabular-nums">
                    {tComp?.active ? `${tComp.completed}/${tComp.eligible}` : 'No data'}
                  </span>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                  <span className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">
                    Focus ({Math.round((fComp?.effectiveWeight ?? 0.2) * 100)}%)
                  </span>
                  <p className="text-2xl font-black text-[var(--text-primary)] mt-0.5 font-mono tabular-nums">
                    {fComp?.active ? `${fComp.score}%` : '—'}
                  </p>
                  <span className="text-[10px] text-[var(--text-muted)] font-medium font-mono tabular-nums">
                    {fComp?.active ? `${fComp.actualMinutes}m` : 'No data'}
                  </span>
                </div>
              </div>
            </div>
          </Card>

          {/* 4. Analytics Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)] tracking-tight">Productivity Score Trend</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">Daily trajectory over the last {timeRange}</p>
                </div>
                <Badge variant="emerald">Score</Badge>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="scoreAreaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis dataKey="day" stroke="var(--chart-axis)" fontSize={11} tickLine={false} />
                    <YAxis stroke="var(--chart-axis)" fontSize={11} tickLine={false} domain={[0, 100]} />
                    <Tooltip content={<CustomChartTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="var(--chart-1)"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#scoreAreaGradient)"
                      name="Score"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)] tracking-tight">Habit & Task Execution Rates</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">Daily adherence percentage across habits and tasks</p>
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis dataKey="day" stroke="var(--chart-axis)" fontSize={11} tickLine={false} />
                    <YAxis stroke="var(--chart-axis)" fontSize={11} tickLine={false} domain={[0, 100]} />
                    <Tooltip content={<CustomChartTooltip />} />
                    <Bar dataKey="habits" fill="var(--chart-1)" radius={[4, 4, 0, 0]} name="Habits" />
                    <Bar dataKey="tasks" fill="var(--chart-2)" radius={[4, 4, 0, 0]} name="Tasks" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)] tracking-tight">Deep Work Focus Minutes</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">Daily verified focus minutes</p>
                </div>
                <Badge variant="amber">Minutes</Badge>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                    <XAxis dataKey="day" stroke="var(--chart-axis)" fontSize={11} tickLine={false} />
                    <YAxis stroke="var(--chart-axis)" fontSize={11} tickLine={false} />
                    <Tooltip content={<CustomChartTooltip />} />
                    <Bar dataKey="focusMinutes" fill="var(--chart-3)" radius={[4, 4, 0, 0]} name="Focus Minutes" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[var(--text-primary)] tracking-tight">Completed Tasks by Category</h3>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">Real distribution across your completed tasks</p>
                </div>
                <Badge variant="purple">Distribution</Badge>
              </div>

              {domainBreakdown.length > 0 ? (
                <div className="h-64 w-full flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={domainBreakdown}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {domainBreakdown.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-default)',
                          borderRadius: '0.75rem',
                          fontSize: '11px',
                          color: 'var(--text-primary)'
                        }}
                        formatter={(value) => [`${value}%`, 'Share']}
                      />
                      <Legend
                        formatter={(value) => <span className="text-xs text-[var(--text-primary)]">{value}</span>}
                        layout="horizontal"
                        verticalAlign="bottom"
                        align="center"
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState
                  icon={BarChart3}
                  title="No completed tasks in range"
                  description="Complete tasks in Daily Planner to populate your category distribution."
                />
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  )
}

export default Analysis
