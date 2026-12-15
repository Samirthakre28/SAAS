import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Plus,
  Flame,
  Clock,
  CheckCircle2,
  Circle,
  Edit2,
  Archive,
  Pause,
  Play,
  Search,
  ArrowUpDown,
  Calendar,
  History,
  Sparkles,
  Code,
  BookOpen,
  Dumbbell,
  Droplets,
  Brain,
  Heart,
  Target,
  Coffee,
  Zap,
  Check,
  AlertCircle,
  TrendingUp,
  Award,
  Loader2,
  RotateCcw
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { StatCard } from '../components/ui/StatCard.jsx'
import { ProgressBar } from '../components/ui/ProgressBar.jsx'
import { habitsApi, getApiErrorMessage } from '../services/api.js'
import { useAuth } from '../hooks/useAuth.js'
import { useGuestAuth } from '../hooks/useGuestAuth.js'

const CATEGORIES = [
  { id: 'all', label: 'All Habits' },
  { id: 'study', label: 'Study' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'skills', label: 'Skills' },
  { id: 'health', label: 'Health' },
  { id: 'personal', label: 'Personal' },
  { id: 'custom', label: 'Custom' }
]

const STATUS_FILTERS = [
  { id: 'active', label: 'Active' },
  { id: 'paused', label: 'Paused' },
  { id: 'archived', label: 'Archived' },
  { id: 'all', label: 'All' }
]

const ICON_OPTIONS = [
  { id: 'code', label: 'Code', icon: Code },
  { id: 'book-open', label: 'Reading', icon: BookOpen },
  { id: 'dumbbell', label: 'Fitness', icon: Dumbbell },
  { id: 'droplets', label: 'Health', icon: Droplets },
  { id: 'brain', label: 'Focus', icon: Brain },
  { id: 'sparkles', label: 'Skills', icon: Sparkles },
  { id: 'heart', label: 'Wellness', icon: Heart },
  { id: 'target', label: 'Target', icon: Target },
  { id: 'coffee', label: 'Routine', icon: Coffee },
  { id: 'zap', label: 'Energy', icon: Zap }
]

const WEEKDAY_NAMES = [
  { dayIndex: 1, short: 'M', full: 'Mon' },
  { dayIndex: 2, short: 'T', full: 'Tue' },
  { dayIndex: 3, short: 'W', full: 'Wed' },
  { dayIndex: 4, short: 'T', full: 'Thu' },
  { dayIndex: 5, short: 'F', full: 'Fri' },
  { dayIndex: 6, short: 'S', full: 'Sat' },
  { dayIndex: 0, short: 'S', full: 'Sun' }
]

const getCategoryConfig = (category) => {
  switch (category?.toLowerCase()) {
    case 'study':
      return { badge: 'emerald', text: 'text-[var(--text-primary)]', bg: 'bg-[var(--bg-cream)]', border: 'border-[var(--border-default)]' }
    case 'fitness':
      return { badge: 'amber', text: 'text-[var(--text-primary)]', bg: 'bg-[var(--bg-secondary)]', border: 'border-[var(--border-default)]' }
    case 'skills':
      return { badge: 'purple', text: 'text-[var(--text-primary)]', bg: 'bg-[var(--bg-secondary)]', border: 'border-[var(--border-default)]' }
    case 'health':
      return { badge: 'blue', text: 'text-[var(--text-primary)]', bg: 'bg-[var(--bg-secondary)]', border: 'border-[var(--border-default)]' }
    case 'personal':
      return { badge: 'rose', text: 'text-[var(--text-primary)]', bg: 'bg-[var(--bg-secondary)]', border: 'border-[var(--border-default)]' }
    default:
      return { badge: 'default', text: 'text-[var(--text-secondary)]', bg: 'bg-[var(--bg-secondary)]', border: 'border-[var(--border-default)]' }
  }
}

const renderHabitIcon = (iconName, className = 'w-5 h-5') => {
  switch (iconName) {
    case 'code':
      return <Code className={className} />
    case 'book-open':
      return <BookOpen className={className} />
    case 'dumbbell':
      return <Dumbbell className={className} />
    case 'droplets':
    case 'droplet':
      return <Droplets className={className} />
    case 'brain':
      return <Brain className={className} />
    case 'sparkles':
      return <Sparkles className={className} />
    case 'heart':
      return <Heart className={className} />
    case 'target':
      return <Target className={className} />
    case 'coffee':
      return <Coffee className={className} />
    case 'zap':
      return <Zap className={className} />
    default:
      return <Target className={className} />
  }
}

export const Habits = () => {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const { requireAuthOrPrompt, consumePendingAction } = useGuestAuth()
  const [habits, setHabits] = useState([])
  const [todayLocalDate, setTodayLocalDate] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [pageError, setPageError] = useState('')

  const [statusFilter, setStatusFilter] = useState('active')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('streak_desc')

  // Track in-flight mutations by habit ID to prevent duplicate submissions
  const [mutatingIds, setMutatingIds] = useState({})
  const [measurableDrafts, setMeasurableDrafts] = useState({})

  // Create / Edit Modal States
  const [isFormModalOpen, setIsFormModalOpen] = useState(false)
  const [editingHabit, setEditingHabit] = useState(null)
  const [isSavingForm, setIsSavingForm] = useState(false)
  const [formSubmitError, setFormSubmitError] = useState('')

  // Archive Confirmation Modal
  const [habitToArchive, setHabitToArchive] = useState(null)
  const [isArchiving, setIsArchiving] = useState(false)

  // History & Stats Modal
  const [historyHabit, setHistoryHabit] = useState(null)
  const [historyLogs, setHistoryLogs] = useState([])
  const [historyStats, setHistoryStats] = useState(null)
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)
  const [historyError, setHistoryError] = useState('')

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'study',
    icon: 'code',
    habitType: 'boolean',
    scheduleType: 'daily',
    selectedWeekdays: [1, 2, 3, 4, 5, 6, 0],
    targetValue: 1,
    targetUnit: 'boolean',
    startDate: '',
    endDate: '',
    reminderTime: ''
  })
  const [formErrors, setFormErrors] = useState({})

  const fetchHabits = useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsLoading(true)
    setPageError('')
    try {
      const response = await habitsApi.list({ status: statusFilter })
      const data = response.data?.data || {}
      setHabits(Array.isArray(data.habits) ? data.habits : [])
      setTodayLocalDate(data.todayLocalDate || '')
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Failed to load your habits.'))
    } finally {
      setIsLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    if (isAuthLoading) return
    if (!isAuthenticated) {
      setHabits([])
      setTodayLocalDate(new Date().toISOString().slice(0, 10))
      setPageError('')
      setIsLoading(false)
      return
    }

    let isMounted = true

    const loadInitial = async () => {
      try {
        const response = await habitsApi.list({ status: statusFilter })
        if (!isMounted) return
        const data = response.data?.data || {}
        setHabits(Array.isArray(data.habits) ? data.habits : [])
        setTodayLocalDate(data.todayLocalDate || '')
        setPageError('')
      } catch (err) {
        if (!isMounted) return
        setPageError(getApiErrorMessage(err, 'Failed to load your habits.'))
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadInitial()

    return () => {
      isMounted = false
    }
  }, [statusFilter, isAuthLoading, isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated || isLoading) return
    const pending = consumePendingAction('CREATE_HABIT')
    if (pending) {
      setEditingHabit(null)
      setFormSubmitError('')
      setFormData({
        title: '',
        description: '',
        category: selectedCategory !== 'all' ? selectedCategory : 'study',
        icon: 'code',
        habitType: 'boolean',
        scheduleType: 'daily',
        selectedWeekdays: [1, 2, 3, 4, 5, 6, 0],
        targetValue: 1,
        targetUnit: 'boolean',
        startDate: todayLocalDate || new Date().toISOString().slice(0, 10),
        endDate: '',
        reminderTime: ''
      })
      setFormErrors({})
      setIsFormModalOpen(true)
    }
  }, [isAuthenticated, isLoading, consumePendingAction, selectedCategory, todayLocalDate])

  const setHabitMutating = (habitId, active) => {
    setMutatingIds((prev) => {
      if (active) return { ...prev, [habitId]: true }
      const next = { ...prev }
      delete next[habitId]
      return next
    })
  }

  // Dashboard Metrics derived from backend-computed habits
  const activeHabits = habits.filter((h) => h.status === 'active')
  const scheduledTodayHabits = activeHabits.filter((h) => h.isScheduledToday)
  const completedTodayCount = scheduledTodayHabits.filter((h) => h.completedToday).length
  const overallCompletionPercentage =
    scheduledTodayHabits.length > 0
      ? Math.round((completedTodayCount / scheduledTodayHabits.length) * 100)
      : 0
  const bestCurrentStreak =
    habits.length > 0 ? Math.max(...habits.map((h) => h.longestStreak || h.streak || 0)) : 0

  // Filter & Sort Logic
  const filteredAndSortedHabits = useMemo(() => {
    return habits
      .filter((habit) => {
        const matchesCategory =
          selectedCategory === 'all' || habit.category?.toLowerCase() === selectedCategory.toLowerCase()
        const matchesSearch =
          habit.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (habit.description && habit.description.toLowerCase().includes(searchQuery.toLowerCase()))
        return matchesCategory && matchesSearch
      })
      .sort((a, b) => {
        if (sortBy === 'streak_desc') {
          return (b.currentStreak || 0) - (a.currentStreak || 0)
        }
        if (sortBy === 'rate_desc') {
          return (b.completionRate || 0) - (a.completionRate || 0)
        }
        if (sortBy === 'name_asc') {
          return a.title.localeCompare(b.title)
        }
        return 0
      })
  }, [habits, selectedCategory, searchQuery, sortBy])

  // Boolean Toggle (Check In / Undo)
  const handleToggleBoolean = async (habit) => {
    if (!requireAuthOrPrompt({ type: 'CREATE_HABIT', route: '/habits', label: 'check in habits' })) {
      return
    }
    if (mutatingIds[habit.id]) return
    setPageError('')
    setHabitMutating(habit.id, true)
    try {
      if (habit.completedToday) {
        await habitsApi.undoCheckIn(habit.id, todayLocalDate)
      } else {
        await habitsApi.checkIn(habit.id, { scheduledDate: todayLocalDate })
      }
      await fetchHabits(false)
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Unable to update habit check-in.'))
    } finally {
      setHabitMutating(habit.id, false)
    }
  }

  // Measurable Progress Log / Edit
  const handleLogMeasurable = async (habit, nextValue) => {
    if (!requireAuthOrPrompt({ type: 'CREATE_HABIT', route: '/habits', label: 'log habit progress' })) {
      return
    }
    if (mutatingIds[habit.id]) return
    const numericVal = Number(nextValue)
    if (!Number.isFinite(numericVal) || numericVal < 0) {
      setPageError('Please enter a valid non-negative number.')
      return
    }
    setPageError('')
    setHabitMutating(habit.id, true)
    try {
      await habitsApi.updateCheckIn(habit.id, {
        scheduledDate: todayLocalDate,
        actualValue: numericVal
      })
      setMeasurableDrafts((prev) => {
        const next = { ...prev }
        delete next[habit.id]
        return next
      })
      await fetchHabits(false)
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Unable to update measurable progress.'))
    } finally {
      setHabitMutating(habit.id, false)
    }
  }

  // Undo Measurable / Reset Today
  const handleUndoCheckIn = async (habit, targetDate = todayLocalDate) => {
    if (!requireAuthOrPrompt({ type: 'CREATE_HABIT', route: '/habits', label: 'undo habit check-ins' })) {
      return
    }
    if (mutatingIds[habit.id]) return
    setPageError('')
    setHabitMutating(habit.id, true)
    try {
      await habitsApi.undoCheckIn(habit.id, targetDate)
      await fetchHabits(false)
      if (historyHabit?.id === habit.id) {
        await openHistoryModal(habit)
      }
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Unable to undo habit check-in.'))
    } finally {
      setHabitMutating(habit.id, false)
    }
  }

  // Pause / Resume Habit
  const handleTogglePause = async (habit) => {
    if (!requireAuthOrPrompt({ type: 'CREATE_HABIT', route: '/habits', label: 'pause or resume habits' })) {
      return
    }
    if (mutatingIds[habit.id]) return
    setPageError('')
    setHabitMutating(habit.id, true)
    try {
      if (habit.status === 'paused') {
        await habitsApi.resume(habit.id)
      } else {
        await habitsApi.pause(habit.id)
      }
      await fetchHabits(false)
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Unable to update habit status.'))
    } finally {
      setHabitMutating(habit.id, false)
    }
  }

  // Archive Habit
  const handleConfirmArchive = async () => {
    if (!habitToArchive || isArchiving) return
    setIsArchiving(true)
    setPageError('')
    try {
      await habitsApi.archive(habitToArchive.id)
      setHabitToArchive(null)
      await fetchHabits(false)
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Unable to archive habit.'))
    } finally {
      setIsArchiving(false)
    }
  }

  // Open History & Stats Modal
  const openHistoryModal = async (habit) => {
    setHistoryHabit(habit)
    setIsLoadingHistory(true)
    setHistoryError('')
    try {
      const [detailRes, logsRes, statsRes] = await Promise.all([
        habitsApi.getById(habit.id),
        habitsApi.getLogs(habit.id),
        habitsApi.getStats(habit.id)
      ])
      if (detailRes.data?.data?.habit) {
        setHistoryHabit(detailRes.data.data.habit)
      }
      setHistoryLogs(logsRes.data?.data?.logs || [])
      setHistoryStats(statsRes.data?.data || null)
    } catch (err) {
      setHistoryError(getApiErrorMessage(err, 'Failed to load habit history and statistics.'))
    } finally {
      setIsLoadingHistory(false)
    }
  }

  // Open Add Modal
  const handleOpenAddModal = () => {
    if (!requireAuthOrPrompt({ type: 'CREATE_HABIT', route: '/habits', label: 'create and track a habit' })) {
      return
    }
    setEditingHabit(null)
    setFormSubmitError('')
    setFormData({
      title: '',
      description: '',
      category: selectedCategory !== 'all' ? selectedCategory : 'study',
      icon: 'code',
      habitType: 'boolean',
      scheduleType: 'daily',
      selectedWeekdays: [1, 2, 3, 4, 5, 6, 0],
      targetValue: 1,
      targetUnit: 'boolean',
      startDate: todayLocalDate || '',
      endDate: '',
      reminderTime: ''
    })
    setFormErrors({})
    setIsFormModalOpen(true)
  }

  // Open Edit Modal
  const handleOpenEditModal = (habit) => {
    const isMeasurable = habit.targetUnit && habit.targetUnit !== 'boolean'
    setEditingHabit(habit)
    setFormSubmitError('')
    setFormData({
      title: habit.title,
      description: habit.description || '',
      category: habit.category || 'study',
      icon: habit.icon || 'code',
      habitType: isMeasurable ? 'measurable' : 'boolean',
      scheduleType: habit.scheduleType || 'daily',
      selectedWeekdays: habit.selectedWeekdays?.length ? habit.selectedWeekdays : [1, 2, 3, 4, 5],
      targetValue: habit.targetValue || 1,
      targetUnit: habit.targetUnit || 'boolean',
      startDate: habit.startDate || todayLocalDate || '',
      endDate: habit.endDate || '',
      reminderTime: habit.reminderTime || ''
    })
    setFormErrors({})
    setIsFormModalOpen(true)
  }

  // Toggle Weekday in Modal
  const handleToggleWeekday = (dayIndex) => {
    setFormData((prev) => {
      const exists = prev.selectedWeekdays.includes(dayIndex)
      if (exists) {
        if (prev.selectedWeekdays.length === 1) return prev
        return {
          ...prev,
          selectedWeekdays: prev.selectedWeekdays.filter((d) => d !== dayIndex)
        }
      }
      return {
        ...prev,
        selectedWeekdays: [...prev.selectedWeekdays, dayIndex]
      }
    })
  }

  // Form Validation
  const validateForm = () => {
    const errors = {}
    if (!formData.title.trim()) {
      errors.title = 'Habit title is required'
    } else if (formData.title.trim().length > 120) {
      errors.title = 'Title cannot exceed 120 characters'
    }

    if (formData.scheduleType === 'custom_weekly' && formData.selectedWeekdays.length === 0) {
      errors.selectedWeekdays = 'Select at least one weekday'
    }

    if (formData.habitType === 'measurable') {
      if (!formData.targetValue || Number(formData.targetValue) < 1) {
        errors.targetValue = 'Target must be at least 1'
      }
      if (!formData.targetUnit.trim() || formData.targetUnit.trim().toLowerCase() === 'boolean') {
        errors.targetUnit = 'Enter a measurement unit (e.g. minutes, pages)'
      }
    }

    if (formData.endDate && formData.startDate && formData.endDate < formData.startDate) {
      errors.endDate = 'End date cannot be earlier than start date'
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  // Save Habit (Create or Update via Backend API)
  const handleSaveHabit = async (e) => {
    e.preventDefault()
    if (isSavingForm || !validateForm()) return

    setIsSavingForm(true)
    setFormSubmitError('')

    const isBoolean = formData.habitType === 'boolean'
    const payload = {
      title: formData.title.trim(),
      description: formData.description.trim(),
      category: formData.category,
      icon: formData.icon,
      scheduleType: formData.scheduleType,
      selectedWeekdays:
        formData.scheduleType === 'daily'
          ? [0, 1, 2, 3, 4, 5, 6]
          : formData.scheduleType === 'weekdays'
          ? [1, 2, 3, 4, 5]
          : formData.selectedWeekdays,
      targetValue: isBoolean ? 1 : Number(formData.targetValue),
      targetUnit: isBoolean ? 'boolean' : formData.targetUnit.trim().toLowerCase(),
      startDate: formData.startDate || undefined,
      endDate: formData.endDate ? formData.endDate : null,
      reminderTime: formData.reminderTime ? formData.reminderTime : null
    }

    try {
      if (editingHabit) {
        await habitsApi.update(editingHabit.id, payload)
      } else {
        await habitsApi.create(payload)
      }
      setIsFormModalOpen(false)
      await fetchHabits(false)
    } catch (err) {
      setFormSubmitError(getApiErrorMessage(err, 'Unable to save habit.'))
    } finally {
      setIsSavingForm(false)
    }
  }

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">My Habits</h1>
            {todayLocalDate && (
              <Badge variant="default" size="sm">
                {todayLocalDate}
              </Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Small habits. Meaningful change. One day at a time.
          </p>
        </div>
        <Button variant="primary" icon={Plus} onClick={handleOpenAddModal} className="shrink-0">
          Create habit
        </Button>
      </div>

      {/* Global Error Banner */}
      {pageError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-primary)]" />
            <span>{pageError}</span>
          </div>
          <Button variant="ghost" size="xs" onClick={() => fetchHabits(true)}>
            Retry
          </Button>
        </div>
      )}

      {/* 2. Habits Dashboard KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="Active Habits"
          value={activeHabits.length}
          subtitle={`${scheduledTodayHabits.length} scheduled today`}
          icon={Target}
          iconColor="text-[var(--text-primary)]"
        />
        <StatCard
          title="Completed Today"
          value={`${completedTodayCount} / ${scheduledTodayHabits.length}`}
          subtitle="Scheduled check-ins done"
          icon={CheckCircle2}
          iconColor="text-[var(--text-primary)]"
        />
        <StatCard
          title="Daily Completion"
          value={`${overallCompletionPercentage}%`}
          subtitle="Today's scheduled progress"
          icon={TrendingUp}
          iconColor="text-[var(--text-primary)]"
          change={overallCompletionPercentage >= 75 ? 'Strong' : 'In Progress'}
          changeType={overallCompletionPercentage >= 75 ? 'positive' : 'neutral'}
        />
        <StatCard
          title="Best Streak"
          value={`${bestCurrentStreak}d`}
          subtitle="Longest recorded streak"
          icon={Flame}
          iconColor="text-[var(--text-primary)]"
        />
      </div>

      {/* 3. Status, Category, Search & Sorting Bar */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1.5">
            {STATUS_FILTERS.map((st) => {
              const isSelected = statusFilter === st.id
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-default)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] border border-transparent'
                  }`}
                >
                  {st.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id
            const count =
              cat.id === 'all'
                ? habits.length
                : habits.filter((h) => h.category?.toLowerCase() === cat.id).length
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] font-bold'
                    : 'bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-active)]'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isSelected ? 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] font-extrabold' : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Search & Sort Row */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search habits by name or keyword..."
              className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl pl-9 pr-4 py-2 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-default)] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] text-xs"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <ArrowUpDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>Sort:</span>
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)] cursor-pointer"
            >
              <option value="streak_desc">Highest Streak</option>
              <option value="rate_desc">Completion Rate</option>
              <option value="name_asc">Name (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. Loading / Habit Cards Grid / Empty State */}
      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-[var(--text-secondary)]">
          <Loader2 className="w-7 h-7 animate-spin text-[var(--text-primary)]" />
          <p className="text-xs font-medium">Getting things ready...</p>
        </div>
      ) : filteredAndSortedHabits.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAndSortedHabits.map((habit) => {
            const catConfig = getCategoryConfig(habit.category)
            const isMutating = Boolean(mutatingIds[habit.id])
            const isMeasurable = habit.targetUnit && habit.targetUnit !== 'boolean'
            const actualToday = habit.actualValueToday ?? 0
            const draftValue =
              measurableDrafts[habit.id] !== undefined ? measurableDrafts[habit.id] : actualToday
            const isArchived = habit.status === 'archived'
            const isPaused = habit.status === 'paused'

            return (
              <Card
                key={habit.id}
                className={`flex flex-col justify-between relative group transition-all duration-200 ${
                  habit.completedToday ? 'border-[var(--border-default)]' : ''
                } ${isPaused || isArchived ? 'opacity-80' : ''}`}
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className={`p-2 rounded-xl ${catConfig.bg} ${catConfig.border} ${catConfig.text} border`}>
                        {renderHabitIcon(habit.icon, 'w-4 h-4')}
                      </div>
                      <Badge variant={catConfig.badge} size="sm">
                        {habit.category}
                      </Badge>
                      {isPaused && (
                        <Badge variant="amber" size="sm">
                          Paused
                        </Badge>
                      )}
                      {isArchived && (
                        <Badge variant="default" size="sm">
                          Archived
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <div className="flex items-center gap-1 text-xs font-bold text-[var(--text-primary)] px-2 py-0.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-default)] font-mono tabular-nums">
                        <Flame className="w-3.5 h-3.5 fill-[var(--decor-gold)]" />
                        <span>{habit.currentStreak ?? 0}d</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openHistoryModal(habit)}
                        title="History & stats"
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>

                      {!isArchived && (
                        <>
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => handleTogglePause(habit)}
                            title={isPaused ? 'Resume habit' : 'Pause habit'}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer disabled:opacity-40"
                          >
                            {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                          </button>

                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => handleOpenEditModal(habit)}
                            title="Edit habit"
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => setHabitToArchive(habit)}
                            title="Archive habit"
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Title & Description */}
                  <h3 className="font-bold text-[var(--text-primary)] text-base tracking-tight mb-1">{habit.title}</h3>
                  {habit.description ? (
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mb-3 leading-relaxed">
                      {habit.description}
                    </p>
                  ) : (
                    <div className="mb-2" />
                  )}

                  {/* Target & Schedule Metadata */}
                  <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)] mb-3">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      <span className="font-medium text-[var(--text-primary)] font-mono tabular-nums">
                        {habit.targetValue} {habit.targetUnit}
                      </span>
                    </div>
                    <span className="text-[var(--text-muted)]">•</span>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                      <span className="capitalize">{habit.scheduleType.replace('_', ' ')}</span>
                    </div>
                  </div>

                  {/* Measurable Progress Bar & Controls */}
                  {isMeasurable && habit.status === 'active' && habit.isScheduledToday && (
                    <div className="mb-4 p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-2">
                      <ProgressBar
                        value={actualToday}
                        max={habit.targetValue}
                        showLabel
                        label={`${actualToday} / ${habit.targetValue} ${habit.targetUnit}`}
                      />
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          disabled={isMutating}
                          value={draftValue}
                          onChange={(e) =>
                            setMeasurableDrafts((prev) => ({ ...prev, [habit.id]: e.target.value }))
                          }
                          aria-label={`Log ${habit.targetUnit} for ${habit.title}`}
                          className="w-20 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg px-2 py-1 text-xs text-[var(--text-primary)] font-mono tabular-nums focus:outline-none focus:border-[var(--border-default)]"
                        />
                        <Button
                          variant="secondary"
                          size="xs"
                          disabled={isMutating}
                          onClick={() => handleLogMeasurable(habit, draftValue)}
                        >
                          Log
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          disabled={isMutating}
                          onClick={() => handleLogMeasurable(habit, actualToday + 1)}
                        >
                          +1
                        </Button>
                        {(actualToday > 0 || habit.completedToday) && (
                          <button
                            type="button"
                            disabled={isMutating}
                            onClick={() => handleUndoCheckIn(habit)}
                            title="Undo today's progress"
                            className="ml-auto p-1 rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer disabled:opacity-40"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Weekly Progress Strip (Real HabitLog Data) */}
                  <div className="mb-4 p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                    <div className="flex items-center justify-between text-[10px] text-[var(--text-secondary)] font-semibold mb-2">
                      <span className="uppercase tracking-wider">Weekly Rhythm</span>
                      <span className="text-[var(--text-primary)] font-bold font-mono tabular-nums">
                        {habit.completionRate ?? 100}% rate
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5 text-center">
                      {(habit.weeklyProgress || []).map((day) => (
                        <div key={day.date} className="flex flex-col items-center gap-1">
                          <span
                            className={`text-[9px] font-bold ${
                              day.isToday ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {day.day}
                          </span>
                          <div
                            className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] transition-all ${
                              day.completed
                                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] font-bold'
                                : day.isToday
                                ? 'border border-dashed border-[var(--border-default)] bg-[var(--bg-cream)] text-[var(--text-primary)]'
                                : day.scheduled && !day.isFuture
                                ? 'bg-[var(--bg-secondary)] text-[var(--text-muted)] border border-[var(--border-default)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                            }`}
                            title={`${day.date} (${day.day}): ${day.status}`}
                          >
                            {day.completed ? (
                              <Check className="w-3 h-3 stroke-[3]" />
                            ) : day.scheduled && !day.isFuture ? (
                              <span className="w-1 h-1 rounded-full bg-[var(--bg-secondary)]" />
                            ) : (
                              <span className="text-[8px] text-[var(--text-secondary)]">-</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Best Streak + Daily Completion Interaction */}
                <div className="pt-3 border-t border-[var(--border-default)] flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                    <Award className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>
                      Best: <strong className="text-[var(--text-secondary)]">{habit.longestStreak ?? 0}d</strong>
                    </span>
                  </div>

                  {habit.status !== 'active' ? (
                    <span className="text-[11px] font-medium text-[var(--text-muted)] capitalize">
                      {habit.status}
                    </span>
                  ) : !habit.isScheduledToday ? (
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">Rest Day</span>
                  ) : isMeasurable ? (
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() =>
                        habit.completedToday
                          ? handleUndoCheckIn(habit)
                          : handleLogMeasurable(habit, habit.targetValue)
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                        habit.completedToday
                          ? 'bg-[var(--bg-cream)] text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--bg-cream)]'
                          : 'bg-[var(--bg-secondary)] hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-default)]'
                      }`}
                    >
                      {habit.completedToday ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-[var(--text-primary)]" />
                          <span>Completed</span>
                        </>
                      ) : (
                        <>
                          <Circle className="w-4 h-4 text-[var(--text-secondary)]" />
                          <span>Complete ({habit.targetValue})</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => handleToggleBoolean(habit)}
                      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50 ${
                        habit.completedToday
                          ? 'bg-[var(--bg-cream)] text-[var(--text-primary)] border border-[var(--border-default)] hover:bg-[var(--bg-cream)]'
                          : 'bg-[var(--bg-secondary)] hover:bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-default)]'
                      }`}
                    >
                      {isMutating ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : habit.completedToday ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-[var(--text-primary)]" />
                          <span>Completed</span>
                        </>
                      ) : (
                        <>
                          <Circle className="w-4 h-4 text-[var(--text-secondary)]" />
                          <span>Check In</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={searchQuery || selectedCategory !== 'all' || statusFilter !== 'active' ? Search : Target}
          title={
            searchQuery || selectedCategory !== 'all'
              ? 'No matching habits found'
              : `No ${statusFilter === 'all' ? '' : statusFilter} habits yet`
          }
          description={
            searchQuery || selectedCategory !== 'all'
              ? `We couldn't find any habits matching "${searchQuery || selectedCategory}". Try resetting your filters.`
              : 'Start building daily academic discipline. Set up your first study, fitness, or skill routine.'
          }
          actionLabel={
            searchQuery || selectedCategory !== 'all'
              ? 'Reset Filters'
              : statusFilter === 'active'
              ? 'Create First Habit'
              : 'View Active Habits'
          }
          onAction={
            searchQuery || selectedCategory !== 'all'
              ? () => {
                  setSearchQuery('')
                  setSelectedCategory('all')
                }
              : statusFilter === 'active'
              ? handleOpenAddModal
              : () => setStatusFilter('active')
          }
        />
      )}

      {/* 5. CREATE / EDIT HABIT MODAL */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={editingHabit ? 'Edit Habit' : 'Create New Habit'}
        subtitle="Configure schedule frequency, boolean or measurable targets, and dates."
      >
        <form onSubmit={handleSaveHabit} className="space-y-4">
          {formSubmitError && (
            <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-primary)]" />
              <span>{formSubmitError}</span>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
              Habit Title <span className="text-[var(--text-primary)]">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Morning Algorithm Practice"
              value={formData.title}
              onChange={(e) => {
                setFormData({ ...formData, title: e.target.value })
                if (formErrors.title) setFormErrors({ ...formErrors, title: null })
              }}
              className={`w-full bg-[var(--bg-secondary)] border rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none transition-colors ${
                formErrors.title ? 'border-[var(--border-default)] focus:border-[var(--border-default)]' : 'border-[var(--border-default)] focus:border-[var(--border-default)]'
              }`}
            />
            {formErrors.title && (
              <p className="text-[11px] text-[var(--text-primary)] mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                <span>{formErrors.title}</span>
              </p>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Description (Optional)</label>
            <textarea
              rows="2"
              placeholder="e.g. Solve 1 medium LeetCode problem block before morning classes"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-default)] transition-colors"
            />
          </div>

          {/* Category & Icon Picker */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Category</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)] capitalize cursor-pointer"
              >
                {CATEGORIES.filter((c) => c.id !== 'all').map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Icon Visual</label>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {ICON_OPTIONS.map((item) => {
                  const ItemIcon = item.icon
                  const isSelected = formData.icon === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setFormData({ ...formData, icon: item.id })}
                      title={item.label}
                      className={`p-2 rounded-lg border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)]'
                          : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <ItemIcon className="w-4 h-4" />
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Habit Type: Boolean vs Measurable */}
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Tracking Type</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'boolean', label: 'Yes / No (Boolean)' },
                { id: 'measurable', label: 'Measurable Target' }
              ].map((ht) => (
                <button
                  key={ht.id}
                  type="button"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      habitType: ht.id,
                      targetValue: ht.id === 'boolean' ? 1 : prev.targetValue > 1 ? prev.targetValue : 30,
                      targetUnit:
                        ht.id === 'boolean'
                          ? 'boolean'
                          : prev.targetUnit === 'boolean'
                          ? 'minutes'
                          : prev.targetUnit
                    }))
                  }
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border text-center transition-all cursor-pointer ${
                    formData.habitType === ht.id
                      ? 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)] font-bold'
                      : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-default)]'
                  }`}
                >
                  {ht.label}
                </button>
              ))}
            </div>
          </div>

          {/* Target Value & Unit (for Measurable) */}
          {formData.habitType === 'measurable' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                  Target Value <span className="text-[var(--text-primary)]">*</span>
                </label>
                <input
                  type="number"
                  min="1"
                  value={formData.targetValue}
                  onChange={(e) => setFormData({ ...formData, targetValue: e.target.value })}
                  className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
                />
                {formErrors.targetValue && (
                  <p className="text-[11px] text-[var(--text-primary)] mt-1">{formErrors.targetValue}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                  Unit of Measure <span className="text-[var(--text-primary)]">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. minutes, pages, litres"
                  value={formData.targetUnit}
                  onChange={(e) => setFormData({ ...formData, targetUnit: e.target.value })}
                  className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
                />
                {formErrors.targetUnit && (
                  <p className="text-[11px] text-[var(--text-primary)] mt-1">{formErrors.targetUnit}</p>
                )}
              </div>
            </div>
          )}

          {/* Schedule Type */}
          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Schedule Rhythm</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'daily', label: 'Daily (7 Days)' },
                { id: 'weekdays', label: 'Weekdays (Mon-Fri)' },
                { id: 'custom_weekly', label: 'Custom Weekly' }
              ].map((sch) => (
                <button
                  key={sch.id}
                  type="button"
                  onClick={() => setFormData({ ...formData, scheduleType: sch.id })}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold border text-center transition-all cursor-pointer ${
                    formData.scheduleType === sch.id
                      ? 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)] font-bold'
                      : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-default)]'
                  }`}
                >
                  {sch.label}
                </button>
              ))}
            </div>
          </div>

          {/* Weekday Selection (For Custom Weekly) */}
          {formData.scheduleType === 'custom_weekly' && (
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                Select Active Days <span className="text-[var(--text-primary)]">*</span>
              </label>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAY_NAMES.map((wd) => {
                  const isDaySelected = formData.selectedWeekdays.includes(wd.dayIndex)
                  return (
                    <button
                      key={wd.dayIndex}
                      type="button"
                      onClick={() => handleToggleWeekday(wd.dayIndex)}
                      className={`py-2 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                        isDaySelected
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] border-[var(--accent-primary)] shadow-sm'
                          : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-muted)] hover:border-[var(--border-active)]'
                      }`}
                    >
                      {wd.full}
                    </button>
                  )
                })}
              </div>
              {formErrors.selectedWeekdays && (
                <p className="text-[11px] text-[var(--text-primary)] mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  <span>{formErrors.selectedWeekdays}</span>
                </p>
              )}
            </div>
          )}

          {/* Start Date, End Date & Reminder Time */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Start Date</label>
              <input
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">End Date (Opt)</label>
              <input
                type="date"
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
              />
              {formErrors.endDate && (
                <p className="text-[11px] text-[var(--text-primary)] mt-1">{formErrors.endDate}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Reminder Time</label>
              <input
                type="time"
                value={formData.reminderTime}
                onChange={(e) => setFormData({ ...formData, reminderTime: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
              />
            </div>
          </div>

          {/* Modal Actions */}
          <div className="pt-4 border-t border-[var(--border-default)] flex justify-end gap-3">
            <Button variant="ghost" size="sm" type="button" onClick={() => setIsFormModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={isSavingForm}>
              {isSavingForm ? 'Saving...' : editingHabit ? 'Save Changes' : 'Create Habit'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 6. ARCHIVE CONFIRMATION DIALOG */}
      <Modal
        isOpen={!!habitToArchive}
        onClose={() => setHabitToArchive(null)}
        title="Archive Habit"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs leading-relaxed">
            <AlertCircle className="w-5 h-5 shrink-0 text-[var(--text-primary)] mt-0.5" />
            <p>
              Are you sure you want to archive <strong className="text-[var(--text-primary)] font-bold">&quot;{habitToArchive?.title}&quot;</strong>?
              Archived habits are hidden from your daily list and cannot be edited or resumed, while preserving past logs.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-default)]">
            <Button variant="ghost" size="sm" onClick={() => setHabitToArchive(null)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" disabled={isArchiving} onClick={handleConfirmArchive}>
              {isArchiving ? 'Archiving...' : 'Archive Habit'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* 7. HABIT HISTORY & STATS MODAL (REAL HABITLOG DATA) */}
      <Modal
        isOpen={!!historyHabit}
        onClose={() => setHistoryHabit(null)}
        title={historyHabit?.title || 'Habit History'}
        subtitle="Real HabitLog history and computed schedule adherence"
        maxWidth="max-w-xl"
      >
        {isLoadingHistory ? (
          <div className="py-10 flex flex-col items-center justify-center gap-2 text-[var(--text-secondary)]">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--text-primary)]" />
            <span className="text-xs">Loading logs and statistics...</span>
          </div>
        ) : historyError ? (
          <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-primary)]" />
            <span>{historyError}</span>
          </div>
        ) : (
          <div className="space-y-4">
            {historyStats && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                  <p className="text-[10px] text-[var(--text-secondary)]">Current Streak</p>
                  <p className="text-lg font-bold text-[var(--text-primary)] font-mono tabular-nums">
                    {historyStats.currentStreak}d
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                  <p className="text-[10px] text-[var(--text-secondary)]">Longest Streak</p>
                  <p className="text-lg font-bold text-[var(--text-primary)] font-mono tabular-nums">
                    {historyStats.longestStreak}d
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                  <p className="text-[10px] text-[var(--text-secondary)]">Completed Days</p>
                  <p className="text-lg font-bold text-[var(--text-primary)] font-mono tabular-nums">
                    {historyStats.totalCompletedScheduledDays}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                  <p className="text-[10px] text-[var(--text-secondary)]">Completion Rate</p>
                  <p className="text-lg font-bold text-[var(--text-primary)] font-mono tabular-nums">
                    {historyStats.completionRate}%
                  </p>
                </div>
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold text-[var(--text-primary)] mb-2">
                Recorded Logs (Last 30 Days)
              </h4>
              {historyLogs.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-center">
                  No check-in logs recorded in this period yet.
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {historyLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono tabular-nums text-[var(--text-primary)] font-semibold">
                          {log.scheduledDate}
                        </span>
                        <Badge
                          variant={
                            log.status === 'completed'
                              ? 'emerald'
                              : log.status === 'missed'
                              ? 'rose'
                              : 'default'
                          }
                          size="sm"
                        >
                          {log.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-[var(--text-secondary)] font-mono tabular-nums">
                        <span>
                          {log.actualValue} {historyHabit?.targetUnit}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Habits
