import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Calendar,
  Flame,
  CheckCircle2,
  Clock,
  ChevronLeft,
  ChevronRight,
  Target,
  Sparkles,
  Award,
  AlertCircle,
  Loader2
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Button } from '../components/ui/Button.jsx'
import { StatCard } from '../components/ui/StatCard.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { activityApi, getApiErrorMessage } from '../services/api.js'
import { useAuth } from '../hooks/useAuth.js'
import { useGuestAuth } from '../hooks/useGuestAuth.js'

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', 'Sun']
const FALLBACK_CURRENT_YEAR = new Date().getUTCFullYear()

const getIntensityClasses = (level, isFuture = false) => {
  if (isFuture) {
    return 'bg-[#E3DACB]/70 dark:bg-[#342E26] border border-dashed border-[#CBBBA5] dark:border-[#4A4137] opacity-60 cursor-not-allowed'
  }
  switch (level) {
    case 0:
      return 'bg-[#E5D9C7] dark:bg-[#342E26] border border-[#CBBBA5] dark:border-[#4A4137] hover:border-[#927858]'
    case 1:
      return 'bg-[#D0BFA5] dark:bg-[#4B4034] border border-[#BFA98C] dark:border-[#6A5A49] hover:border-[#66533F]'
    case 2:
      return 'bg-[#B69D7D] dark:bg-[#7A6650] border border-[#A08667] dark:border-[#927858] hover:border-[#4D3D2D]'
    case 3:
      return 'bg-[#927858] dark:bg-[#A58C69] border border-[#7C6447] dark:border-[#D0BFA5] hover:border-[#382F25]'
    case 4:
      return 'bg-[#66533F] dark:bg-[#D0BFA5] border border-[#4D3D2D] dark:border-[#FAF8F3] hover:border-[#382F25]'
    default:
      return 'bg-[#E5D9C7] dark:bg-[#342E26] border border-[#CBBBA5] dark:border-[#4A4137]'
  }
}

export const YearlyActivity = () => {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const { openLoginPrompt } = useGuestAuth()
  const [selectedYear, setSelectedYear] = useState(null)
  const [heatmapPayload, setHeatmapPayload] = useState(null)
  const [selectedDate, setSelectedDate] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchHeatmap = useCallback(async (yearParam) => {
    setError('')
    try {
      const params = yearParam ? { year: yearParam } : {}
      const response = await activityApi.getHeatmap(params)
      const data = response.data?.data || null
      setHeatmapPayload(data)
      if (data) {
        setSelectedYear(data.year)
        const todayMatch = data.days?.find((d) => d.isToday)
        setSelectedDate(todayMatch || data.days?.[data.days.length - 1] || null)
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load yearly activity heatmap.'))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAuthLoading) return
    if (!isAuthenticated) {
      setHeatmapPayload(null)
      setError('')
      setIsLoading(false)
      return
    }
    let isMounted = true
    const load = async () => {
      try {
        const params = selectedYear ? { year: selectedYear } : {}
        const response = await activityApi.getHeatmap(params)
        if (!isMounted) return
        const data = response.data?.data || null
        setHeatmapPayload(data)
        if (data) {
          if (!selectedYear) setSelectedYear(data.year)
          const todayMatch = data.days?.find((d) => d.isToday)
          setSelectedDate(todayMatch || data.days?.[data.days.length - 1] || null)
        }
        setError('')
      } catch (err) {
        if (!isMounted) return
        setError(getApiErrorMessage(err, 'Failed to load yearly activity heatmap.'))
      } finally {
        if (isMounted) setIsLoading(false)
      }
    }
    load()
    return () => {
      isMounted = false
    }
  }, [selectedYear, isAuthLoading, isAuthenticated])

  const heatmapData = useMemo(() => heatmapPayload?.days || [], [heatmapPayload])
  const yearStats = heatmapPayload?.summary || {
    activeDaysCount: 0,
    totalTrackedDays: 0,
    totalHabits: 0,
    totalTasks: 0,
    totalFocusHours: 0,
    currentStreak: 0,
    longestStreak: 0
  }
  const currentYear = heatmapPayload?.currentYear || selectedYear || FALLBACK_CURRENT_YEAR
  const displayYear = heatmapPayload?.year || selectedYear || currentYear
  const todayLocalDate = heatmapPayload?.todayLocalDate || ''

  const { weekColumns, monthOffsets } = useMemo(() => {
    if (heatmapData.length === 0) return { weekColumns: [], monthOffsets: [] }
    const getMondayFirstIndex = (utcDay) => (utcDay === 0 ? 6 : utcDay - 1)
    const firstDayIndex = getMondayFirstIndex(heatmapData[0].dayOfWeek)
    const weeks = []
    let currentWeek = new Array(firstDayIndex).fill(null)
    const monthsSeen = new Set()
    const offsets = []

    heatmapData.forEach((dayItem) => {
      const monthNum = Number(dayItem.date.split('-')[1]) - 1
      if (!monthsSeen.has(monthNum)) {
        monthsSeen.add(monthNum)
        offsets.push({ month: MONTH_NAMES[monthNum], weekIndex: weeks.length })
      }
      currentWeek.push(dayItem)
      if (currentWeek.length === 7) {
        weeks.push(currentWeek)
        currentWeek = []
      }
    })

    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) currentWeek.push(null)
      weeks.push(currentWeek)
    }

    return { weekColumns: weeks, monthOffsets: offsets }
  }, [heatmapData])

  if (!isAuthLoading && !isAuthenticated) {
    return (
      <div className="space-y-6 pb-12">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Yearly Activity
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Every day adds to the bigger picture.
          </p>
        </div>
        <EmptyState
          icon={Calendar}
          title="Your journey is waiting to be written."
          description="Create a free account to build your personal activity history over time."
          actionLabel="Create account"
          onAction={() => openLoginPrompt({ type: 'VIEW_YEARLY', route: '/yearly', label: 'view your yearly activity' })}
        />
      </div>
    )
  }

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-150">
      {/* 1. Page Header & Year Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Badge variant="emerald" size="sm">Annual Consistency</Badge>
            <span className="text-xs text-[var(--text-muted)]">
              {heatmapPayload?.isLeapYear ? '366 Days (Leap Year)' : '365 Days'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">Yearly Activity</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Verified ActivityEvent consistency across the calendar year.
          </p>
        </div>

        <div className="flex items-center gap-2 p-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSelectedYear(displayYear - 1)}
            title="Previous calendar year"
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="text-sm font-extrabold text-[var(--text-primary)] px-3 font-mono tabular-nums">
            {displayYear}
          </span>

          <button
            type="button"
            onClick={() => setSelectedYear(displayYear + 1)}
            disabled={displayYear >= currentYear}
            title={displayYear >= currentYear ? 'Cannot view future calendar years' : 'Next calendar year'}
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="ghost" size="xs" onClick={() => fetchHeatmap(selectedYear)}>
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-[var(--text-secondary)]">
          <Loader2 className="w-7 h-7 animate-spin text-[var(--text-primary)]" />
          <p className="text-xs font-medium">Loading yearly activity heatmap...</p>
        </div>
      ) : (
        <>
          {/* 2. Activity Summary KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            <StatCard
              title="Active Days"
              value={yearStats.activeDaysCount}
              subtitle={`of ${yearStats.totalTrackedDays} days`}
              icon={Calendar}
              iconColor="text-[var(--text-primary)]"
            />
            <StatCard
              title="Habits Done"
              value={yearStats.totalHabits}
              subtitle="Annual check-ins"
              icon={CheckCircle2}
              iconColor="text-[var(--text-primary)]"
            />
            <StatCard
              title="Tasks Done"
              value={yearStats.totalTasks}
              subtitle="Deliverables finished"
              icon={Target}
              iconColor="text-[var(--text-primary)]"
            />
            <StatCard
              title="Focus Hours"
              value={`${yearStats.totalFocusHours}h`}
              subtitle="Deep work logged"
              icon={Clock}
              iconColor="text-[var(--text-primary)]"
            />
            <StatCard
              title="Current Streak"
              value={`${yearStats.currentStreak}d`}
              subtitle="Active unbroken"
              icon={Flame}
              iconColor="text-[var(--text-primary)]"
            />
            <StatCard
              title="Longest Streak"
              value={`${yearStats.longestStreak}d`}
              subtitle="Annual peak record"
              icon={Award}
              iconColor="text-[var(--text-primary)]"
            />
          </div>

          {yearStats.activeDaysCount === 0 && (
            <EmptyState
              icon={Sparkles}
              title={`No recorded activity in ${displayYear} yet`}
              description="Complete a habit check-in, finish a task in Daily Planner, or log a Focus session to light up your consistency grid."
            />
          )}

          {/* 3. 365-Day Activity Heatmap Card */}
          <Card className="p-6 relative bg-[#F1EADF] dark:bg-[#29241E] border-[#CBBBA5] dark:border-[#4A4137]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <h3 className="text-base font-bold text-[#382F25] dark:text-[#FAF8F3] tracking-tight">
                  Consistency Heatmap ({displayYear})
                </h3>
                <p className="text-xs text-[#695A49] dark:text-[#D5C9B7] mt-0.5">
                  Click any cell to inspect verified ActivityEvents
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#695A49] dark:text-[#D5C9B7] bg-[#E3DACB] dark:bg-[#342E26] border border-[#CBBBA5] dark:border-[#4A4137] px-3 py-1.5 rounded-xl">
                <span className="text-[11px] font-semibold text-[#695A49] dark:text-[#D5C9B7]">Less</span>
                {[
                  { level: 0, label: 'No activity (0 actions)' },
                  { level: 1, label: 'Low (1–2 actions)' },
                  { level: 2, label: 'Moderate (3–4 actions)' },
                  { level: 3, label: 'Good (5–6 actions)' },
                  { level: 4, label: 'Excellent (7+ actions)' }
                ].map((item) => (
                  <div
                    key={item.level}
                    className={`w-3.5 h-3.5 rounded-[3px] ${getIntensityClasses(item.level)} transition-transform hover:scale-125`}
                    title={item.label}
                  />
                ))}
                <span className="text-[11px] font-semibold text-[#695A49] dark:text-[#D5C9B7]">More</span>
              </div>
            </div>

            <div className="overflow-x-auto pb-3">
              <div className="min-w-[680px] lg:min-w-0 w-full">
                {/* Synchronized Month Labels Grid */}
                <div className="flex items-end gap-2 mb-2">
                  <div className="w-7 shrink-0" aria-hidden="true" />
                  <div
                    className="grid gap-[3px] flex-1 text-[11px] font-semibold text-[#695A49] dark:text-[#D5C9B7]"
                    style={{
                      gridTemplateColumns: `repeat(${Math.max(1, weekColumns.length)}, minmax(0, 1fr))`
                    }}
                  >
                    {monthOffsets.map((mo) => (
                      <span
                        key={mo.month}
                        style={{ gridColumnStart: mo.weekIndex + 1 }}
                        className="whitespace-nowrap leading-none"
                      >
                        {mo.month}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Weekday Labels + 53-Week CSS Grid */}
                <div className="flex items-stretch gap-2">
                  <div className="grid grid-rows-7 gap-[3px] w-7 shrink-0 text-[9px] font-semibold text-[#695A49] dark:text-[#B0A28F] select-none">
                    {WEEKDAY_LABELS.map((label, idx) => (
                      <span key={idx} className="flex items-center leading-none">
                        {label}
                      </span>
                    ))}
                  </div>

                  <div
                    className="grid gap-[3px] flex-1"
                    style={{
                      gridTemplateColumns: `repeat(${Math.max(1, weekColumns.length)}, minmax(0, 1fr))`
                    }}
                  >
                    {weekColumns.map((week, wIdx) => (
                      <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                        {week.map((dayItem, dIdx) => {
                          if (!dayItem) {
                            return <div key={`empty-${dIdx}`} className="w-full aspect-square" />
                          }

                          const isSelected = selectedDate?.date === dayItem.date
                          const tooltipText = dayItem.isFuture
                            ? `${dayItem.date}: Future date`
                            : `${dayItem.date}: ${dayItem.totalCount} actions (${dayItem.completedHabits} habits, ${dayItem.completedTasks} tasks, ${dayItem.focusMinutes}m focus)`

                          return (
                            <button
                              key={dayItem.date}
                              type="button"
                              onClick={() => setSelectedDate(dayItem)}
                              title={tooltipText}
                              aria-label={tooltipText}
                              className={`w-full aspect-square rounded-[3px] transition-transform cursor-pointer relative ${getIntensityClasses(
                                dayItem.intensityLevel,
                                dayItem.isFuture
                              )} ${
                                isSelected
                                  ? 'ring-2 ring-[#382F25] dark:ring-[#FAF8F3] scale-115 z-20'
                                  : dayItem.isToday
                                  ? 'ring-2 ring-[#4D3D2D] dark:ring-[#D0BFA5] ring-offset-1 ring-offset-[#F1EADF] dark:ring-offset-[#29241E] scale-105 z-10'
                                  : 'hover:scale-110'
                              }`}
                            />
                          )
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#695A49] dark:text-[#B0A28F] pt-4 border-t border-[#CBBBA5] dark:border-[#4A4137]">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-[2px] bg-[#E5D9C7] dark:bg-[#342E26] border border-[#CBBBA5] dark:border-[#4A4137] ring-1 ring-[#4D3D2D] dark:ring-[#D0BFA5] inline-block" />
                <span>Outlined box marks today&apos;s date ({todayLocalDate})</span>
              </div>
              <span>Intensity = Habits + Tasks + (Focus Minutes ÷ 30)</span>
            </div>
          </Card>

          {/* 4. Activity Details Drill-Down Card */}
          {selectedDate && (
            <Card className="p-6 animate-in fade-in duration-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-[var(--border-default)]">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant={selectedDate.totalCount > 0 ? 'emerald' : 'default'}>
                      {selectedDate.isToday
                        ? "Today's Verified Record"
                        : selectedDate.isFuture
                        ? 'Upcoming Date'
                        : 'Historical Record'}
                    </Badge>
                    <span className="text-xs text-[var(--text-muted)] font-mono tabular-nums">{selectedDate.date}</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-[var(--text-primary)] tracking-tight">
                    Activity Details
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-[var(--text-secondary)]">Total Intensity:</span>
                  <span className="text-xs font-bold text-[var(--text-primary)] bg-[var(--bg-cream)] border border-[var(--border-default)] px-2.5 py-1 rounded-lg font-mono tabular-nums">
                    Level {selectedDate.intensityLevel} • {selectedDate.totalCount} Actions
                  </span>
                </div>
              </div>

              {selectedDate.totalCount > 0 || selectedDate.focusMinutes > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                  <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex flex-col justify-between">
                    <div className="flex items-center gap-2 text-[var(--text-primary)] mb-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span className="text-xs font-semibold uppercase tracking-wider">Habits Completed</span>
                    </div>
                    <div className="text-2xl font-black text-[var(--text-primary)] font-mono tabular-nums">
                      {selectedDate.completedHabits}
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-1">Verified check-ins</p>
                  </div>

                  <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex flex-col justify-between">
                    <div className="flex items-center gap-2 text-[var(--text-primary)] mb-2">
                      <Target className="w-4 h-4" />
                      <span className="text-xs font-semibold uppercase tracking-wider">Tasks Finished</span>
                    </div>
                    <div className="text-2xl font-black text-[var(--text-primary)] font-mono tabular-nums">
                      {selectedDate.completedTasks}
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-1">Deliverables completed</p>
                  </div>

                  <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex flex-col justify-between">
                    <div className="flex items-center gap-2 text-[var(--text-primary)] mb-2">
                      <Clock className="w-4 h-4" />
                      <span className="text-xs font-semibold uppercase tracking-wider">Deep Work Focus</span>
                    </div>
                    <div className="text-2xl font-black text-[var(--text-primary)] font-mono tabular-nums">
                      {selectedDate.focusMinutes}m
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-1 font-mono tabular-nums">
                      {(selectedDate.focusMinutes / 60).toFixed(1)} hours logged
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex flex-col justify-between">
                    <div className="flex items-center gap-2 text-[var(--text-primary)] mb-2">
                      <Sparkles className="w-4 h-4" />
                      <span className="text-xs font-semibold uppercase tracking-wider">Total Actions</span>
                    </div>
                    <div className="text-2xl font-black text-[var(--text-primary)] font-mono tabular-nums">
                      {selectedDate.totalCount}
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                      Canonical ActivityEvents
                    </p>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={Calendar}
                  title={selectedDate.isFuture ? 'Future Date Ahead' : 'Rest & Recovery Day'}
                  description={
                    selectedDate.isFuture
                      ? `This date is in the future (${selectedDate.date}).`
                      : `No verified student activity logged on ${selectedDate.date}.`
                  }
                />
              )}
            </Card>
          )}
        </>
      )}
    </div>
  )
}

export default YearlyActivity
