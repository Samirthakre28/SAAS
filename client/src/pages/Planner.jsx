import React, { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Plus,
  CheckCircle2,
  Circle,
  Clock,
  AlertCircle,
  Target,
  Edit2,
  Trash2,
  Search,
  ArrowUpDown,
  Calendar,
  Timer,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Flame
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import { StatCard } from '../components/ui/StatCard.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { tasksApi, habitsApi, goalsApi, getApiErrorMessage } from '../services/api.js'
import { useAuth } from '../hooks/useAuth.js'
import { useGuestAuth } from '../hooks/useGuestAuth.js'

const CATEGORIES = [
  { id: 'all', label: 'All Categories' },
  { id: 'study', label: 'Study' },
  { id: 'skills', label: 'Skills' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'health', label: 'Health' },
  { id: 'personal', label: 'Personal' },
  { id: 'custom', label: 'Custom' }
]

const PRIORITIES = [
  { id: 'all', label: 'All Priorities' },
  { id: 'urgent_important', label: 'Urgent & Important' },
  { id: 'high', label: 'High Priority' },
  { id: 'medium', label: 'Medium Priority' },
  { id: 'low', label: 'Low Priority' }
]

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const addDaysUtc = (dateStr, deltaDays) => {
  if (!dateStr) return ''
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays))
  const yy = String(dt.getUTCFullYear()).padStart(4, '0')
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(dt.getUTCDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

const buildWeekDays = (anchorDateStr, todayDateStr) => {
  if (!anchorDateStr) return []
  const [y, m, d] = anchorDateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  const dow = dt.getUTCDay()
  const offsetToMonday = dow === 0 ? -6 : 1 - dow
  const monday = addDaysUtc(anchorDateStr, offsetToMonday)

  const days = []
  for (let i = 0; i < 7; i++) {
    const date = addDaysUtc(monday, i)
    const [yy, mm, dd] = date.split('-').map(Number)
    const dayDow = new Date(Date.UTC(yy, mm - 1, dd)).getUTCDay()
    days.push({
      date,
      dayShort: WEEKDAY_SHORT[dayDow],
      dayNumber: String(dd).padStart(2, '0'),
      isToday: date === todayDateStr
    })
  }
  return days
}

const getPriorityConfig = (priority) => {
  switch (priority) {
    case 'urgent_important':
      return { label: 'Urgent', badge: 'rose', bg: 'bg-[var(--bg-secondary)]', text: 'text-[var(--text-primary)]', border: 'border-[var(--border-default)]' }
    case 'high':
      return { label: 'High', badge: 'amber', bg: 'bg-[var(--bg-secondary)]', text: 'text-[var(--text-primary)]', border: 'border-[var(--border-default)]' }
    case 'medium':
      return { label: 'Medium', badge: 'blue', bg: 'bg-[var(--bg-secondary)]', text: 'text-[var(--text-primary)]', border: 'border-[var(--border-default)]' }
    case 'low':
      return { label: 'Low', badge: 'default', bg: 'bg-[var(--bg-secondary)]', text: 'text-[var(--text-secondary)]', border: 'border-[var(--border-default)]' }
    default:
      return { label: 'Normal', badge: 'default', bg: 'bg-[var(--bg-secondary)]', text: 'text-[var(--text-secondary)]', border: 'border-[var(--border-default)]' }
  }
}

const getCategoryBadgeVariant = (category) => {
  switch (category?.toLowerCase()) {
    case 'study':
      return 'emerald'
    case 'skills':
      return 'purple'
    case 'fitness':
      return 'amber'
    case 'health':
      return 'blue'
    default:
      return 'default'
  }
}

export const Planner = () => {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const { requireAuthOrPrompt, consumePendingAction } = useGuestAuth()
  const [tasks, setTasks] = useState([])
  const [habits, setHabits] = useState([])
  const [goals, setGoals] = useState([])
  const [stats, setStats] = useState(null)
  const [todayLocalDate, setTodayLocalDate] = useState('')
  const [selectedDate, setSelectedDate] = useState('')
  const [weekAnchorDate, setWeekAnchorDate] = useState('')

  const [isLoading, setIsLoading] = useState(true)
  const [pageError, setPageError] = useState('')

  const [activeSection, setActiveSection] = useState('today') // today, pending, upcoming, completed, overdue, all
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [selectedPriority, setSelectedPriority] = useState('all')
  const [sortBy, setSortBy] = useState('due_time')

  // Track in-flight row actions
  const [mutatingTaskIds, setMutatingTaskIds] = useState({})

  // Add/Edit Modal States
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState(null)
  const [isSavingForm, setIsSavingForm] = useState(false)
  const [formSubmitError, setFormSubmitError] = useState('')

  // Delete Confirmation Modal State
  const [taskToDelete, setTaskToDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    notes: '',
    scheduledDate: '',
    dueTime: '',
    priority: 'medium',
    category: 'study',
    estimatedDurationMinutes: 30,
    habitId: '',
    goalId: ''
  })
  const [formErrors, setFormErrors] = useState({})

  const fetchPlannerData = useCallback(async () => {
    setPageError('')
    try {
      const [tasksRes, statsRes, habitsRes, goalsRes] = await Promise.all([
        tasksApi.list(),
        tasksApi.getStats(),
        habitsApi.list({ status: 'active' }),
        goalsApi.list({ status: 'all' }).catch(() => null)
      ])
      const tasksPayload = tasksRes.data?.data || {}
      const statsPayload = statsRes.data?.data || null
      const habitsPayload = habitsRes.data?.data || {}
      const goalsPayload = goalsRes?.data?.data || {}

      const resolvedToday = tasksPayload.todayLocalDate || statsPayload?.todayLocalDate || ''
      setTasks(Array.isArray(tasksPayload.tasks) ? tasksPayload.tasks : [])
      setStats(statsPayload)
      setHabits(Array.isArray(habitsPayload.habits) ? habitsPayload.habits : [])
      setGoals(Array.isArray(goalsPayload.goals) ? goalsPayload.goals.filter((g) => g.status !== 'archived') : [])
      setTodayLocalDate(resolvedToday)
      setSelectedDate((prev) => prev || resolvedToday)
      setWeekAnchorDate((prev) => prev || resolvedToday)
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Failed to load your planner tasks.'))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAuthLoading) return
    if (!isAuthenticated) {
      const localToday = new Date().toISOString().slice(0, 10)
      setTasks([])
      setStats(null)
      setHabits([])
      setGoals([])
      setTodayLocalDate(localToday)
      setSelectedDate((prev) => prev || localToday)
      setWeekAnchorDate((prev) => prev || localToday)
      setPageError('')
      setIsLoading(false)
      return
    }

    let isMounted = true

    const loadInitial = async () => {
      try {
        const [tasksRes, statsRes, habitsRes, goalsRes] = await Promise.all([
          tasksApi.list(),
          tasksApi.getStats(),
          habitsApi.list({ status: 'active' }),
          goalsApi.list({ status: 'all' }).catch(() => null)
        ])
        if (!isMounted) return
        const tasksPayload = tasksRes.data?.data || {}
        const statsPayload = statsRes.data?.data || null
        const habitsPayload = habitsRes.data?.data || {}
        const goalsPayload = goalsRes?.data?.data || {}

        const resolvedToday = tasksPayload.todayLocalDate || statsPayload?.todayLocalDate || ''
        setTasks(Array.isArray(tasksPayload.tasks) ? tasksPayload.tasks : [])
        setStats(statsPayload)
        setHabits(Array.isArray(habitsPayload.habits) ? habitsPayload.habits : [])
        setGoals(Array.isArray(goalsPayload.goals) ? goalsPayload.goals.filter((g) => g.status !== 'archived') : [])
        setTodayLocalDate(resolvedToday)
        setSelectedDate((prev) => prev || resolvedToday)
        setWeekAnchorDate((prev) => prev || resolvedToday)
        setPageError('')
      } catch (err) {
        if (!isMounted) return
        setPageError(getApiErrorMessage(err, 'Failed to load your planner tasks.'))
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
  }, [isAuthLoading, isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated || isLoading) return
    const pending = consumePendingAction('CREATE_TASK')
    if (pending) {
      setEditingTask(null)
      setFormSubmitError('')
      setFormData({
        title: '',
        notes: '',
        scheduledDate: pending.payload?.scheduledDate || selectedDate || todayLocalDate || new Date().toISOString().slice(0, 10),
        dueTime: '',
        priority: 'medium',
        category: 'study',
        estimatedDurationMinutes: 30,
        habitId: '',
        goalId: ''
      })
      setFormErrors({})
      setIsModalOpen(true)
    }
  }, [isAuthenticated, isLoading, consumePendingAction, selectedDate, todayLocalDate])

  const setTaskMutating = (taskId, active) => {
    setMutatingTaskIds((prev) => {
      if (active) return { ...prev, [taskId]: true }
      const next = { ...prev }
      delete next[taskId]
      return next
    })
  }

  const habitTitleById = useMemo(() => {
    const map = new Map()
    for (const h of habits) {
      map.set(h.id, h.title)
    }
    return map
  }, [habits])

  const goalTitleById = useMemo(() => {
    const map = new Map()
    for (const g of goals) {
      map.set(g.id, g.title)
    }
    return map
  }, [goals])

  const weekDays = useMemo(() => {
    return buildWeekDays(weekAnchorDate || todayLocalDate, todayLocalDate)
  }, [weekAnchorDate, todayLocalDate])

  // KPI metrics (from backend stats with fallback to loaded tasks)
  const tasksDueTodayCount = stats?.dueTodayCount ?? tasks.filter((t) => t.scheduledDate === todayLocalDate).length
  const completedTodayCount =
    stats?.completedTodayCount ??
    tasks.filter((t) => t.scheduledDate === todayLocalDate && t.status === 'completed').length
  const overdueTasksCount =
    stats?.overdueCount ??
    tasks.filter((t) => t.isOverdue).length
  const todayCompletionRate = stats?.todayCompletionRate ?? 0

  // Filter & Sort Tasks
  const visibleTasks = useMemo(() => {
    return tasks
      .filter((task) => {
        if (activeSection === 'today') {
          if (selectedDate && task.scheduledDate !== selectedDate) return false
        } else if (activeSection === 'pending') {
          if (task.status === 'completed' || task.status === 'cancelled') return false
        } else if (activeSection === 'upcoming') {
          if (!todayLocalDate || task.scheduledDate <= todayLocalDate || task.status === 'completed') {
            return false
          }
        } else if (activeSection === 'completed') {
          if (task.status !== 'completed') return false
        } else if (activeSection === 'overdue') {
          if (!task.isOverdue) return false
        }

        if (selectedCategory !== 'all' && task.category?.toLowerCase() !== selectedCategory.toLowerCase()) {
          return false
        }

        if (selectedPriority !== 'all' && task.priority !== selectedPriority) {
          return false
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase()
          const matchTitle = task.title.toLowerCase().includes(q)
          const matchNotes = task.notes && task.notes.toLowerCase().includes(q)
          const linkedHabitTitle = task.habitId ? habitTitleById.get(task.habitId) || '' : ''
          const matchHabit = linkedHabitTitle.toLowerCase().includes(q)
          if (!matchTitle && !matchNotes && !matchHabit) return false
        }

        return true
      })
      .sort((a, b) => {
        if (sortBy === 'due_time') {
          if (a.scheduledDate !== b.scheduledDate) {
            return a.scheduledDate.localeCompare(b.scheduledDate)
          }
          if (!a.dueTime) return 1
          if (!b.dueTime) return -1
          return a.dueTime.localeCompare(b.dueTime)
        }
        if (sortBy === 'priority') {
          const rank = { urgent_important: 4, high: 3, medium: 2, low: 1 }
          return (rank[b.priority] || 0) - (rank[a.priority] || 0)
        }
        if (sortBy === 'duration') {
          return (a.estimatedDurationMinutes || 0) - (b.estimatedDurationMinutes || 0)
        }
        if (sortBy === 'title') {
          return a.title.localeCompare(b.title)
        }
        return 0
      })
  }, [
    tasks,
    activeSection,
    selectedDate,
    todayLocalDate,
    selectedCategory,
    selectedPriority,
    searchQuery,
    sortBy,
    habitTitleById
  ])

  // Complete / Reopen Task
  const handleToggleTaskCompletion = async (task) => {
    if (!requireAuthOrPrompt({ type: 'CREATE_TASK', route: '/planner', label: 'complete and save tasks' })) {
      return
    }
    if (mutatingTaskIds[task.id]) return
    setPageError('')
    setTaskMutating(task.id, true)
    try {
      if (task.status === 'completed') {
        await tasksApi.reopen(task.id)
      } else {
        await tasksApi.complete(task.id)
      }
      await fetchPlannerData()
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Unable to update task completion.'))
    } finally {
      setTaskMutating(task.id, false)
    }
  }

  // Open Add Task Modal
  const handleOpenAddModal = (dateToSchedule = selectedDate || todayLocalDate) => {
    if (
      !requireAuthOrPrompt({
        type: 'CREATE_TASK',
        route: '/planner',
        label: 'add and save a task',
        payload: { scheduledDate: dateToSchedule || todayLocalDate || '' }
      })
    ) {
      return
    }
    setEditingTask(null)
    setFormSubmitError('')
    setFormData({
      title: '',
      notes: '',
      scheduledDate: dateToSchedule || todayLocalDate || '',
      dueTime: '',
      priority: 'medium',
      category: 'study',
      estimatedDurationMinutes: 30,
      habitId: '' ,
      goalId: ''
    })
    setFormErrors({})
    setIsModalOpen(true)
  }

  // Open Edit Task Modal
  const handleOpenEditModal = (task) => {
    if (!requireAuthOrPrompt({ type: 'CREATE_TASK', route: '/planner', label: 'edit tasks' })) {
      return
    }
    setEditingTask(task)
    setFormSubmitError('')
    setFormData({
      title: task.title,
      notes: task.notes || '',
      scheduledDate: task.scheduledDate || todayLocalDate || '',
      dueTime: task.dueTime || '',
      priority: task.priority || 'medium',
      category: task.category || 'study',
      estimatedDurationMinutes: task.estimatedDurationMinutes || 30,
      habitId: task.habitId || '',
      goalId: task.goalId || ''
    })
    setFormErrors({})
    setIsModalOpen(true)
  }

  // Form Validation
  const validateForm = () => {
    const errors = {}
    if (!formData.title.trim()) {
      errors.title = 'Task title is required'
    } else if (formData.title.trim().length > 180) {
      errors.title = 'Title cannot exceed 180 characters'
    }

    if (!formData.scheduledDate) {
      errors.scheduledDate = 'Scheduled date is required'
    }

    const dur = Number(formData.estimatedDurationMinutes)
    if (!Number.isFinite(dur) || dur < 5 || dur > 720) {
      errors.estimatedDurationMinutes = 'Duration must be between 5 and 720 minutes'
    }

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  // Save Task (Create or Update)
  const handleSaveTask = async (e) => {
    e.preventDefault()
    if (isSavingForm || !validateForm()) return

    setIsSavingForm(true)
    setFormSubmitError('')

    const payload = {
      title: formData.title.trim(),
      notes: formData.notes.trim(),
      scheduledDate: formData.scheduledDate,
      dueTime: formData.dueTime ? formData.dueTime : null,
      priority: formData.priority,
      category: formData.category,
      estimatedDurationMinutes: Number(formData.estimatedDurationMinutes),
      habitId: formData.habitId ? formData.habitId : null,
      goalId: formData.goalId ? formData.goalId : null
    }

    try {
      if (editingTask) {
        await tasksApi.update(editingTask.id, payload)
      } else {
        await tasksApi.create(payload)
      }
      setIsModalOpen(false)
      await fetchPlannerData()
    } catch (err) {
      setFormSubmitError(getApiErrorMessage(err, 'Unable to save task.'))
    } finally {
      setIsSavingForm(false)
    }
  }

  // Delete Task
  const handleConfirmDelete = async () => {
    if (!taskToDelete || isDeleting) return
    setIsDeleting(true)
    setPageError('')
    try {
      await tasksApi.remove(taskToDelete.id)
      setTaskToDelete(null)
      await fetchPlannerData()
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Unable to delete task.'))
    } finally {
      setIsDeleting(false)
    }
  }

  const handleShiftWeek = (deltaDays) => {
    const base = weekAnchorDate || todayLocalDate
    if (!base) return
    setWeekAnchorDate(addDaysUtc(base, deltaDays))
  }

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            {todayLocalDate && (
              <Badge variant="emerald" size="sm">
                Today: {todayLocalDate}
              </Badge>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">Daily Planner</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Bring a little clarity to your day. One thing at a time.
          </p>
        </div>
        <Button
          variant="primary"
          icon={Plus}
          onClick={() => handleOpenAddModal(selectedDate || todayLocalDate)}
          className="shrink-0"
        >
          Add task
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
          <Button variant="ghost" size="xs" onClick={fetchPlannerData}>
            Retry
          </Button>
        </div>
      )}

      {/* 2. KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="Tasks Due Today"
          value={tasksDueTodayCount}
          subtitle={todayLocalDate ? `Scheduled for ${todayLocalDate}` : 'Current day'}
          icon={Calendar}
          iconColor="text-[var(--text-primary)]"
        />
        <StatCard
          title="Completed Today"
          value={completedTodayCount}
          subtitle={`${Math.max(0, tasksDueTodayCount - completedTodayCount)} pending`}
          icon={CheckCircle2}
          iconColor="text-[var(--text-primary)]"
        />
        <StatCard
          title="Overdue Tasks"
          value={overdueTasksCount}
          subtitle={overdueTasksCount > 0 ? 'Requires attention' : 'All up to date'}
          icon={AlertTriangle}
          iconColor={overdueTasksCount > 0 ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}
          change={overdueTasksCount > 0 ? 'Urgent' : 'Clear'}
          changeType={overdueTasksCount > 0 ? 'negative' : 'positive'}
        />
        <StatCard
          title="Completion Rate"
          value={`${todayCompletionRate}%`}
          subtitle="Today's task factor"
          icon={Target}
          iconColor="text-[var(--text-primary)]"
          change={todayCompletionRate >= 75 ? 'On Track' : 'In Progress'}
          changeType={todayCompletionRate >= 75 ? 'positive' : 'neutral'}
        />
      </div>

      {/* Overdue Warning Alert Banner */}
      {overdueTasksCount > 0 && activeSection !== 'overdue' && (
        <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-[var(--text-primary)] shrink-0" />
            <p className="text-xs text-[var(--text-primary)]">
              You have <strong className="font-bold text-[var(--text-primary)]">{overdueTasksCount} overdue task{overdueTasksCount > 1 ? 's' : ''}</strong> from past days. Clear them to protect your productivity score.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('overdue')}
            className="text-xs font-bold text-[var(--text-primary)] hover:text-[var(--text-primary)] underline underline-offset-2 self-start sm:self-auto cursor-pointer"
          >
            Review Overdue ({overdueTasksCount})
          </button>
        </div>
      )}

      {/* 3. Weekly Date Selector Strip */}
      <Card className="p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[var(--text-primary)]" />
            <span className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">Week Navigator</span>
            {selectedDate && selectedDate !== todayLocalDate && (
              <span className="text-[11px] text-[var(--text-primary)] bg-[var(--bg-secondary)] border border-[var(--border-default)] px-2 py-0.5 rounded-md font-semibold font-mono tabular-nums">
                Viewing {selectedDate}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleShiftWeek(-7)}
              title="Previous week"
              className="p-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedDate(todayLocalDate)
                setWeekAnchorDate(todayLocalDate)
                setActiveSection('today')
              }}
              className={`text-xs font-semibold px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                selectedDate === todayLocalDate
                  ? 'text-[var(--text-primary)] bg-[var(--bg-cream)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-secondary)]'
              }`}
            >
              Jump to Today
            </button>
            <button
              type="button"
              onClick={() => handleShiftWeek(7)}
              title="Next week"
              className="p-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Date Tiles Grid */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {weekDays.map((day) => {
            const isSelected = selectedDate === day.date
            const dayTasks = tasks.filter((t) => t.scheduledDate === day.date && t.status !== 'cancelled')
            const completedCount = dayTasks.filter((t) => t.status === 'completed').length
            const hasPending = dayTasks.length > completedCount

            return (
              <button
                key={day.date}
                type="button"
                onClick={() => {
                  setSelectedDate(day.date)
                  setActiveSection('today')
                }}
                className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] border-[var(--accent-primary)] font-bold'
                    : day.isToday
                    ? 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-active)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className={`text-[10px] uppercase font-semibold ${isSelected ? 'text-[var(--accent-primary-text)]' : 'text-[var(--text-muted)]'}`}>
                  {day.dayShort}
                </span>
                <span className={`text-sm sm:text-base font-extrabold my-0.5 font-mono tabular-nums ${isSelected ? 'text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'}`}>
                  {day.dayNumber}
                </span>

                <div className="flex items-center gap-1 h-2 mt-0.5">
                  {dayTasks.length > 0 ? (
                    hasPending ? (
                      <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-[var(--bg-secondary)]' : 'bg-[var(--accent-primary)]'}`} />
                    ) : (
                      <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-[var(--bg-secondary)]' : 'bg-[var(--bg-secondary)]'}`} />
                    )
                  ) : (
                    <span className="w-1.5 h-1.5" />
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </Card>

      {/* 4. Section Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[var(--border-default)] scrollbar-none">
        {[
          {
            id: 'today',
            label: selectedDate === todayLocalDate ? "Today's Tasks" : `Date: ${selectedDate}`,
            count: tasks.filter((t) => t.scheduledDate === selectedDate).length
          },
          {
            id: 'pending',
            label: 'Pending',
            count: tasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled').length
          },
          {
            id: 'upcoming',
            label: 'Upcoming',
            count: tasks.filter((t) => todayLocalDate && t.scheduledDate > todayLocalDate && t.status !== 'completed').length
          },
          {
            id: 'completed',
            label: 'Completed',
            count: tasks.filter((t) => t.status === 'completed').length
          },
          {
            id: 'overdue',
            label: 'Overdue',
            count: overdueTasksCount,
            isAlert: overdueTasksCount > 0
          },
          {
            id: 'all',
            label: 'All Tasks',
            count: tasks.length
          }
        ].map((tab) => {
          const isActive = activeSection === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-[var(--bg-cream)] text-[var(--text-primary)] border border-[var(--border-default)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-transparent'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold font-mono tabular-nums ${
                  tab.isAlert
                    ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-default)]'
                    : isActive
                    ? 'bg-[var(--bg-cream)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* 5. Search, Filter & Sort Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search deliverables, notes, or linked habits..."
            className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-default)] transition-colors"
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

        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)] cursor-pointer"
          >
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)] cursor-pointer"
          >
            {PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl px-2 py-1">
            <ArrowUpDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-transparent text-xs font-semibold text-[var(--text-primary)] focus:outline-none cursor-pointer pr-1"
            >
              <option value="due_time">Due Date & Time</option>
              <option value="priority">Priority</option>
              <option value="duration">Duration</option>
              <option value="title">Title (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 6. Loading / Task List / Empty State */}
      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-[var(--text-secondary)]">
          <Loader2 className="w-7 h-7 animate-spin text-[var(--text-primary)]" />
          <p className="text-xs font-medium">Getting things ready...</p>
        </div>
      ) : visibleTasks.length > 0 ? (
        <div className="space-y-3">
          {visibleTasks.map((task) => {
            const isCompleted = task.status === 'completed'
            const isOverdue = Boolean(task.isOverdue)
            const isMutating = Boolean(mutatingTaskIds[task.id])
            const priorityConfig = getPriorityConfig(task.priority)
            const linkedHabitTitle = task.habitId ? habitTitleById.get(task.habitId) : null
            const linkedGoalTitle = task.goalId ? goalTitleById.get(task.goalId) : null

            return (
              <Card
                key={task.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all duration-200 ${
                  isCompleted
                    ? 'opacity-75'
                    : isOverdue
                    ? 'bg-[var(--bg-secondary)] border-[var(--border-default)] hover:border-[var(--border-default)]'
                    : ''
                }`}
              >
                <div className="flex items-start gap-3.5 flex-1 min-w-0">
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => handleToggleTaskCompletion(task)}
                    title={isCompleted ? 'Reopen task' : 'Complete task'}
                    className={`mt-0.5 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 disabled:opacity-50 ${
                      isCompleted
                        ? 'text-[var(--text-primary)] hover:text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {isMutating ? (
                      <Loader2 className="w-5 h-5 animate-spin text-[var(--text-primary)]" />
                    ) : isCompleted ? (
                      <CheckCircle2 className="w-5 h-5 fill-[var(--decor-gold)]/10 stroke-[2.5]" />
                    ) : (
                      <Circle className="w-5 h-5 stroke-[2]" />
                    )}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3
                        className={`font-semibold text-sm tracking-tight break-words ${
                          isCompleted ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {task.title}
                      </h3>
                      {isOverdue && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-default)] shrink-0 font-mono tabular-nums">
                          Overdue ({task.scheduledDate})
                        </span>
                      )}
                    </div>

                    {task.notes && (
                      <p className={`text-xs mt-1 leading-relaxed line-clamp-2 ${isCompleted ? 'text-[var(--text-muted)]' : 'text-[var(--text-secondary)]'}`}>
                        {task.notes}
                      </p>
                    )}

                    <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)] mt-2.5 flex-wrap">
                      <Badge variant={priorityConfig.badge} size="sm">
                        {priorityConfig.label}
                      </Badge>

                      <Badge variant={getCategoryBadgeVariant(task.category)} size="sm">
                        {task.category}
                      </Badge>

                      <span className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)] font-mono tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span>{task.scheduledDate}</span>
                      </span>

                      {task.dueTime && (
                        <span
                          className={`flex items-center gap-1 text-[11px] font-semibold font-mono tabular-nums ${
                            isOverdue ? 'text-[var(--text-primary)] font-bold' : 'text-[var(--text-primary)]'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>Due {task.dueTime}</span>
                        </span>
                      )}

                      {task.estimatedDurationMinutes && (
                        <span className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)] font-mono tabular-nums">
                          <Timer className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span>{task.estimatedDurationMinutes} mins</span>
                        </span>
                      )}

                      {linkedHabitTitle && (
                        <span className="flex items-center gap-1 text-[11px] text-[var(--text-primary)] bg-[var(--bg-cream)] px-2 py-0.5 rounded border border-[var(--border-default)] max-w-xs truncate">
                          <Flame className="w-3 h-3 text-[var(--text-primary)] shrink-0" />
                          <span className="truncate">{linkedHabitTitle}</span>
                        </span>
                      )}

                      {linkedGoalTitle && (
                        <span className="flex items-center gap-1 text-[11px] text-[var(--text-primary)] bg-[var(--bg-secondary)] px-2 py-0.5 rounded border border-[var(--border-default)] max-w-xs truncate">
                          <Target className="w-3 h-3 text-[var(--accent-primary)] shrink-0" />
                          <span className="truncate">{linkedGoalTitle}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 self-end sm:self-center shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-[var(--border-default)]">
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => handleOpenEditModal(task)}
                    title="Edit task"
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={isMutating}
                    onClick={() => setTaskToDelete(task)}
                    title="Delete task"
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={searchQuery || selectedCategory !== 'all' || selectedPriority !== 'all' ? Search : CheckCircle2}
          title={
            searchQuery || selectedCategory !== 'all' || selectedPriority !== 'all'
              ? 'No matching tasks found'
              : activeSection === 'completed'
              ? 'No completed tasks yet'
              : activeSection === 'overdue'
              ? 'No overdue tasks!'
              : activeSection === 'upcoming'
              ? 'No upcoming tasks scheduled'
              : activeSection === 'pending'
              ? 'No pending tasks'
              : `All clear for ${selectedDate || 'today'}`
          }
          description={
            searchQuery || selectedCategory !== 'all' || selectedPriority !== 'all'
              ? 'Try clearing your search query or resetting priority and category filters.'
              : activeSection === 'completed'
              ? 'Check off deliverables from your schedule to celebrate your progress.'
              : activeSection === 'overdue'
              ? 'Great work! All your past deliverables have been handled.'
              : activeSection === 'upcoming'
              ? 'Plan ahead by scheduling coursework, exam prep, or project sprints.'
              : 'You have no pending tasks scheduled for this day. Plan a new deliverable.'
          }
          actionLabel={
            searchQuery || selectedCategory !== 'all' || selectedPriority !== 'all'
              ? 'Reset Filters'
              : 'Schedule Task'
          }
          onAction={
            searchQuery || selectedCategory !== 'all' || selectedPriority !== 'all'
              ? () => {
                  setSearchQuery('')
                  setSelectedCategory('all')
                  setSelectedPriority('all')
                }
              : () => handleOpenAddModal(selectedDate || todayLocalDate)
          }
        />
      )}

      {/* 7. ADD / EDIT TASK MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingTask ? 'Edit Deliverable' : 'Add New Task'}
        subtitle="Set clear priorities, due dates, and link optional habits."
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          {formSubmitError && (
            <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-primary)]" />
              <span>{formSubmitError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
              Task Title <span className="text-[var(--text-primary)]">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Read Distributed Systems Chapter 4"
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

          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Notes & Details (Optional)</label>
            <textarea
              rows="2"
              placeholder="Key submission guidelines, lecture slide links, or problem indices"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-default)] transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                Due Date <span className="text-[var(--text-primary)]">*</span>
              </label>
              <input
                type="date"
                value={formData.scheduledDate}
                onChange={(e) => {
                  setFormData({ ...formData, scheduledDate: e.target.value })
                  if (formErrors.scheduledDate) setFormErrors({ ...formErrors, scheduledDate: null })
                }}
                className={`w-full bg-[var(--bg-secondary)] border rounded-xl px-3 py-2 text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none ${
                  formErrors.scheduledDate ? 'border-[var(--border-default)]' : 'border-[var(--border-default)] focus:border-[var(--border-default)]'
                }`}
              />
              {formErrors.scheduledDate && (
                <p className="text-[11px] text-[var(--text-primary)] mt-1">{formErrors.scheduledDate}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Due Time (Opt)</label>
              <input
                type="time"
                value={formData.dueTime}
                onChange={(e) => setFormData({ ...formData, dueTime: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Priority</label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)] cursor-pointer"
              >
                <option value="urgent_important">Urgent & Important</option>
                <option value="high">High Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="low">Low Priority</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Category</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)] capitalize cursor-pointer"
              >
                {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                Estimated Duration (Minutes) <span className="text-[var(--text-primary)]">*</span>
              </label>
              <input
                type="number"
                min="5"
                max="720"
                step="5"
                value={formData.estimatedDurationMinutes}
                onChange={(e) => setFormData({ ...formData, estimatedDurationMinutes: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
              />
              {formErrors.estimatedDurationMinutes && (
                <p className="text-[11px] text-[var(--text-primary)] mt-1">{formErrors.estimatedDurationMinutes}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Link to Habit (Opt)</label>
              <select
                value={formData.habitId}
                onChange={(e) => setFormData({ ...formData, habitId: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)] cursor-pointer"
              >
                <option value="">No habit linked</option>
                {habits.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">Link to Goal (Opt)</label>
            <select
              value={formData.goalId}
              onChange={(e) => setFormData({ ...formData, goalId: e.target.value })}
              className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)] cursor-pointer"
            >
              <option value="">No goal linked</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({g.durationDays}d)
                </option>
              ))}
            </select>
          </div>

          <div className="pt-4 border-t border-[var(--border-default)] flex justify-end gap-3">
            <Button variant="ghost" size="sm" type="button" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={isSavingForm}>
              {isSavingForm ? 'Saving...' : editingTask ? 'Save Changes' : 'Schedule Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* 8. DELETE CONFIRMATION MODAL */}
      <Modal
        isOpen={!!taskToDelete}
        onClose={() => setTaskToDelete(null)}
        title="Delete Deliverable"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs leading-relaxed">
            <AlertCircle className="w-5 h-5 shrink-0 text-[var(--text-primary)] mt-0.5" />
            <p>
              Are you sure you want to delete <strong className="text-[var(--text-primary)] font-bold">&quot;{taskToDelete?.title}&quot;</strong>?
              This task will be permanently removed from your planner.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border-default)]">
            <Button variant="ghost" size="sm" onClick={() => setTaskToDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" disabled={isDeleting} onClick={handleConfirmDelete}>
              {isDeleting ? 'Deleting...' : 'Delete Task'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default Planner
