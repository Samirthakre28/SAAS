import React, { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Target,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  Calendar,
  AlertCircle,
  Loader2,
  Link2
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import { ProgressBar } from '../components/ui/ProgressBar.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { goalsApi, getApiErrorMessage } from '../services/api.js'
import { useAuth } from '../hooks/useAuth.js'
import { useGuestAuth } from '../hooks/useGuestAuth.js'

const GOAL_CATEGORIES = [
  { id: 'study', label: 'Study' },
  { id: 'skills', label: 'Skills' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'health', label: 'Health' },
  { id: 'personal', label: 'Personal' },
  { id: 'custom', label: 'Custom' }
]

const GOAL_DURATIONS = [
  { value: 30, label: '30 Days (Sprint)' },
  { value: 90, label: '90 Days (Quarter)' },
  { value: 180, label: '180 Days (Semester)' }
]

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'paused', label: 'Paused' }
]

const EMPTY_FORM = {
  title: '',
  description: '',
  category: 'study',
  durationDays: 30,
  targetMetric: 30,
  currentMetric: 0,
  unit: 'sessions'
}

export const Goals = () => {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const { requireAuthOrPrompt, consumePendingAction } = useGuestAuth()

  const [goals, setGoals] = useState([])
  const [statusFilter, setStatusFilter] = useState('all')
  const [isLoading, setIsLoading] = useState(true)
  const [pageError, setPageError] = useState('')
  const [mutatingId, setMutatingId] = useState('')

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingGoal, setEditingGoal] = useState(null)
  const [formState, setFormState] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [deletingGoal, setDeletingGoal] = useState(null)

  const loadGoals = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await goalsApi.list({ status: 'all' })
      setGoals(res.data?.data?.goals || [])
      setPageError('')
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Failed to load goals.'))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAuthLoading) return
    if (!isAuthenticated) {
      setGoals([])
      setPageError('')
      setIsLoading(false)
      return
    }
    loadGoals()
  }, [isAuthLoading, isAuthenticated, loadGoals])

  useEffect(() => {
    if (!isAuthenticated || isLoading) return
    const pending = consumePendingAction('CREATE_GOAL')
    if (pending) {
      setEditingGoal(null)
      setFormState(EMPTY_FORM)
      setFormError('')
      setIsModalOpen(true)
    }
  }, [isAuthenticated, isLoading, consumePendingAction])

  const filteredGoals = useMemo(() => {
    if (statusFilter === 'all') return goals
    return goals.filter((g) => g.status === statusFilter)
  }, [goals, statusFilter])

  const openCreateModal = () => {
    if (
      !requireAuthOrPrompt({
        type: 'CREATE_GOAL',
        route: '/goals',
        label: 'create and track a goal'
      })
    ) {
      return
    }
    setEditingGoal(null)
    setFormState(EMPTY_FORM)
    setFormError('')
    setIsModalOpen(true)
  }

  const openEditModal = (goal) => {
    setEditingGoal(goal)
    setFormState({
      title: goal.title || '',
      description: goal.description || '',
      category: goal.category || 'study',
      durationDays: goal.durationDays || 30,
      targetMetric: goal.targetMetric || 1,
      currentMetric: goal.currentMetric ?? 0,
      unit: goal.unit || 'count'
    })
    setFormError('')
    setIsModalOpen(true)
  }

  const handleSaveGoal = async (e) => {
    e.preventDefault()
    if (submitting) return

    const cleanTitle = formState.title.trim()
    if (!cleanTitle) {
      setFormError('Goal title is required.')
      return
    }

    const targetNum = Number(formState.targetMetric)
    const currentNum = Number(formState.currentMetric)
    if (!Number.isFinite(targetNum) || targetNum < 1) {
      setFormError('Target metric must be at least 1.')
      return
    }
    if (!Number.isFinite(currentNum) || currentNum < 0) {
      setFormError('Current progress cannot be negative.')
      return
    }

    setSubmitting(true)
    setFormError('')
    try {
      const payload = {
        title: cleanTitle,
        description: formState.description.trim(),
        category: formState.category,
        durationDays: Number(formState.durationDays),
        targetMetric: targetNum,
        currentMetric: currentNum,
        unit: formState.unit.trim() || 'count'
      }

      if (editingGoal) {
        await goalsApi.update(editingGoal.id, payload)
      } else {
        await goalsApi.create(payload)
      }

      setIsModalOpen(false)
      await loadGoals()
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Unable to save goal.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleStatus = async (goal, nextStatus) => {
    if (mutatingId) return
    setMutatingId(goal.id)
    setPageError('')
    try {
      await goalsApi.update(goal.id, { status: nextStatus })
      await loadGoals()
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Failed to update goal status.'))
    } finally {
      setMutatingId('')
    }
  }

  const handleIncrementProgress = async (goal, delta = 1) => {
    if (mutatingId) return
    setMutatingId(goal.id)
    setPageError('')
    try {
      const nextMetric = Math.max(0, (goal.currentMetric || 0) + delta)
      await goalsApi.update(goal.id, { currentMetric: nextMetric })
      await loadGoals()
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Failed to update goal progress.'))
    } finally {
      setMutatingId('')
    }
  }

  const handleConfirmDelete = async () => {
    if (!deletingGoal || mutatingId) return
    setMutatingId(deletingGoal.id)
    setPageError('')
    try {
      await goalsApi.remove(deletingGoal.id)
      setDeletingGoal(null)
      await loadGoals()
    } catch (err) {
      setPageError(getApiErrorMessage(err, 'Failed to delete goal.'))
    } finally {
      setMutatingId('')
    }
  }

  if (isLoading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center text-[var(--text-secondary)] gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-primary)]" />
        <p className="text-sm font-medium">Loading your goals...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            30 / 90 / 180-Day Planning
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight mt-1">
            Goals
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Turn multi-week academic and personal milestones into measurable progress.
          </p>
        </div>

        <Button variant="primary" size="sm" icon={Plus} onClick={openCreateModal}>
          New Goal
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {STATUS_FILTERS.map((st) => {
          const active = statusFilter === st.id
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] shadow-xs'
                  : 'bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {st.label}
            </button>
          )
        })}
      </div>

      {pageError && (
        <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {!isAuthenticated ? (
        <EmptyState
          icon={Target}
          title="Plan 30, 90, or 180-day milestones"
          description="Create a free account to define measurable goals, link daily tasks, and track completion over your semester."
          actionLabel="Create your first goal"
          onAction={openCreateModal}
        />
      ) : filteredGoals.length === 0 ? (
        <EmptyState
          icon={Target}
          title={statusFilter === 'all' ? 'No goals created yet' : `No ${statusFilter} goals`}
          description="Set a 30-day sprint, 90-day quarter goal, or 180-day semester objective to connect your daily execution."
          actionLabel="New Goal"
          onAction={openCreateModal}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredGoals.map((goal) => {
            const isBusy = mutatingId === goal.id
            return (
              <Card key={goal.id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="default" size="sm">{goal.durationDays}d</Badge>
                        <Badge variant="brown" size="sm">{goal.category}</Badge>
                        <Badge
                          variant={goal.status === 'completed' ? 'emerald' : 'default'}
                          size="sm"
                        >
                          {goal.status}
                        </Badge>
                      </div>
                      <h3 className="text-base font-bold text-[var(--text-primary)] pt-1">
                        {goal.title}
                      </h3>
                      {goal.description && (
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          {goal.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(goal)}
                        aria-label="Edit goal"
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingGoal(goal)}
                        aria-label="Delete goal"
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                        {goal.currentMetric} / {goal.targetMetric} {goal.unit}
                      </span>
                      <span className="font-bold text-[var(--accent-primary)] tabular-nums">
                        {goal.progressPercentage}%
                      </span>
                    </div>
                    <ProgressBar value={goal.progressPercentage} />
                  </div>

                  {/* Metadata */}
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {goal.startDate} → {goal.endDate}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Link2 className="w-3.5 h-3.5" />
                      {goal.completedTasksCount}/{goal.linkedTasksCount} linked tasks
                    </span>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={isBusy || goal.status === 'archived'}
                      onClick={() => handleIncrementProgress(goal, 1)}
                    >
                      +1 {goal.unit}
                    </Button>
                    {goal.status === 'active' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={PauseCircle}
                        disabled={isBusy}
                        onClick={() => handleToggleStatus(goal, 'paused')}
                      >
                        Pause
                      </Button>
                    )}
                    {goal.status === 'paused' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={PlayCircle}
                        disabled={isBusy}
                        onClick={() => handleToggleStatus(goal, 'active')}
                      >
                        Resume
                      </Button>
                    )}
                  </div>

                  {goal.status !== 'completed' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={CheckCircle2}
                      disabled={isBusy}
                      onClick={() => handleToggleStatus(goal, 'completed')}
                    >
                      Mark Complete
                    </Button>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingGoal ? 'Edit Goal' : 'Create Goal'}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
              Goal Title *
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={formState.title}
              onChange={(e) => setFormState({ ...formState, title: e.target.value })}
              placeholder="e.g. Solve 100 DSA Problems Before Placements"
              className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-active)]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
              Description
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              placeholder="Optional context or milestone breakdown"
              className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-active)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                Duration
              </label>
              <select
                value={formState.durationDays}
                onChange={(e) => setFormState({ ...formState, durationDays: Number(e.target.value) })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-active)]"
              >
                {GOAL_DURATIONS.map((d) => (
                  <option key={d.value} value={d.value}>{d.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                Category
              </label>
              <select
                value={formState.category}
                onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-active)]"
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                Target
              </label>
              <input
                type="number"
                min="1"
                required
                value={formState.targetMetric}
                onChange={(e) => setFormState({ ...formState, targetMetric: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-active)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                Current
              </label>
              <input
                type="number"
                min="0"
                required
                value={formState.currentMetric}
                onChange={(e) => setFormState({ ...formState, currentMetric: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-active)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                Unit
              </label>
              <input
                type="text"
                maxLength={30}
                value={formState.unit}
                onChange={(e) => setFormState({ ...formState, unit: e.target.value })}
                placeholder="sessions"
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-active)]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={submitting}>
              {editingGoal ? 'Save Changes' : 'Create Goal'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingGoal)}
        onClose={() => setDeletingGoal(null)}
        title="Delete Goal"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Delete <strong className="text-[var(--text-primary)]">{deletingGoal?.title}</strong>? Any linked tasks will remain in your Planner and simply be unlinked from this goal.
          </p>
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setDeletingGoal(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={Boolean(mutatingId)}
              onClick={handleConfirmDelete}
            >
              Delete Goal
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default Goals
