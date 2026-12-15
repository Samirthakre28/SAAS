import React, { useState, useMemo, useEffect, useCallback } from 'react'
import {
  Trophy,
  Flame,
  Clock,
  Target,
  Shield,
  Zap,
  Sparkles,
  Lock,
  CheckCircle2,
  Check,
  Award,
  Search,
  ArrowUpDown,
  Info,
  AlertCircle,
  Loader2
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import { StatCard } from '../components/ui/StatCard.jsx'
import { ProgressBar } from '../components/ui/ProgressBar.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { achievementsApi, xpApi, getApiErrorMessage } from '../services/api.js'
import { useAuth } from '../hooks/useAuth.js'
import { useGuestAuth } from '../hooks/useGuestAuth.js'

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'habits', label: 'Habits' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'focus', label: 'Focus' },
  { id: 'streaks', label: 'Streaks' },
  { id: 'milestones', label: 'Milestones' }
]

const REASON_LABELS = {
  habit_completion: 'Habit Check-in Completed',
  habit_reversal: 'Habit Check-in Reversed',
  task_completion: 'Planner Task Completed',
  task_reversal: 'Planner Task Reopened',
  focus_block: 'Focus Session Completed',
  streak_7_day: '7-Day Streak Milestone',
  streak_30_day: '30-Day Streak Milestone',
  achievement_unlock: 'Achievement Badge Unlocked',
  admin_adjustment: 'Account XP Adjustment'
}

const formatLedgerReason = (entry) => {
  if (entry.reason === 'achievement_unlock' && entry.metadata?.title) {
    return `Achievement Unlocked: ${entry.metadata.title}`
  }
  return REASON_LABELS[entry.reason] || entry.reason.replace(/_/g, ' ')
}

const formatTimestamp = (iso) => {
  if (!iso) return '—'
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return '—'
  return dt.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

export const Achievements = () => {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const { openLoginPrompt } = useGuestAuth()
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('recently_unlocked')
  const [selectedAchievement, setSelectedAchievement] = useState(null)

  const [achievementsData, setAchievementsData] = useState(null)
  const [xpData, setXpData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      // Evaluate achievements first so any newly unlocked badge XP is reflected in xpSummary
      const achRes = await achievementsApi.list()
      const xpRes = await xpApi.getSummary({ limit: 30 })
      setAchievementsData(achRes.data?.data || null)
      setXpData(xpRes.data?.data || null)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load achievements and XP summary.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAuthLoading) return
    if (!isAuthenticated) {
      setAchievementsData(null)
      setXpData(null)
      setError('')
      setLoading(false)
      return
    }
    let cancelled = false
    achievementsApi
      .list()
      .then(async (achRes) => {
        const xpRes = await xpApi.getSummary({ limit: 30 })
        if (cancelled) return
        setAchievementsData(achRes.data?.data || null)
        setXpData(xpRes.data?.data || null)
        setError('')
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Failed to load achievements and XP summary.'))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [isAuthLoading, isAuthenticated])

  const getBadgeIcon = (iconName) => {
    switch (iconName) {
      case 'flame':
        return Flame
      case 'clock':
        return Clock
      case 'target':
        return Target
      case 'shield':
        return Shield
      case 'zap':
        return Zap
      case 'award':
        return Award
      case 'sparkles':
        return Sparkles
      case 'check':
        return CheckCircle2
      default:
        return Trophy
    }
  }

  const achievements = useMemo(
    () => achievementsData?.achievements || [],
    [achievementsData]
  )
  const summary = achievementsData?.summary || {
    totalAchievements: 0,
    unlockedCount: 0,
    lockedCount: 0,
    completionPercentage: 0,
    totalXpFromBadges: 0
  }

  const level = xpData?.level || 1
  const totalXp = xpData?.totalXp || 0
  const rankTier = xpData?.rankTier || 'Tier I'
  const rankTitle = xpData?.rankTitle || 'Starter'
  const currentLevelXp = xpData?.currentLevelXp || 0
  const levelInterval = xpData?.levelInterval || 200
  const xpToNextLevel = xpData?.xpToNextLevel ?? 200
  const levelProgressPercentage = xpData?.progressPercentage || 0
  const xpHistory = xpData?.history || []

  const filteredAchievements = useMemo(() => {
    return achievements
      .filter((ach) => {
        const matchesCategory =
          selectedCategory === 'all' ||
          ach.category?.toLowerCase() === selectedCategory.toLowerCase()
        const matchesSearch =
          ach.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          ach.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (ach.requirement && ach.requirement.toLowerCase().includes(searchQuery.toLowerCase()))
        return matchesCategory && matchesSearch
      })
      .sort((a, b) => {
        if (sortBy === 'recently_unlocked') {
          if (a.unlocked && !b.unlocked) return -1
          if (!a.unlocked && b.unlocked) return 1
          if (a.unlocked && b.unlocked) {
            return new Date(b.unlockedAt || 0).getTime() - new Date(a.unlockedAt || 0).getTime()
          }
          return (b.progress || 0) - (a.progress || 0)
        }
        if (sortBy === 'xp_desc') {
          return b.xpAwarded - a.xpAwarded
        }
        if (sortBy === 'progress') {
          return (b.progress || 0) - (a.progress || 0)
        }
        if (sortBy === 'title') {
          return a.title.localeCompare(b.title)
        }
        return 0
      })
  }, [achievements, selectedCategory, searchQuery, sortBy])

  const categoryCounts = useMemo(() => {
    const counts = { all: achievements.length }
    CATEGORIES.forEach((c) => {
      if (c.id !== 'all') {
        counts[c.id] = achievements.filter((a) => a.category?.toLowerCase() === c.id).length
      }
    })
    return counts
  }, [achievements])

  if (loading && !achievementsData) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-[var(--text-secondary)] gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--text-primary)]" />
        <p className="text-sm font-medium">Getting things ready...</p>
      </div>
    )
  }

  if (!isAuthLoading && !isAuthenticated) {
    return (
      <div className="space-y-6 pb-12">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Achievements &amp; XP
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Every milestone tells a story. Progress deserves recognition.
          </p>
        </div>
        <EmptyState
          icon={Trophy}
          title="Progress deserves recognition."
          description="Create a free account to earn XP and build your collection of milestones."
          actionLabel="Create account"
          onAction={() => openLoginPrompt({ type: 'VIEW_ACHIEVEMENTS', route: '/achievements', label: 'save XP and unlock achievements' })}
        />
      </div>
    )
  }

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-150">
      {error && (
        <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-3 text-xs text-[var(--text-primary)]">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-primary)]" />
            <span>{error}</span>
          </div>
          <Button variant="ghost" size="xs" onClick={loadData}>
            Retry
          </Button>
        </div>
      )}

      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider bg-[var(--bg-cream)] border border-[var(--border-default)] px-2.5 py-0.5 rounded-full">
              Gamification & Rank
            </span>
            <span className="text-xs text-[var(--text-muted)]">{summary.completionPercentage}% Unlocked</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">Achievements</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Celebrate consistency, effort, and meaningful progress.
          </p>
        </div>

        {/* Current XP & Level Quick Pill */}
        <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] flex items-center gap-3 self-start sm:self-auto shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-[var(--bg-cream)] flex items-center justify-center text-[var(--text-primary)] font-black text-sm shadow-md">
            L{level}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-[var(--text-primary)]">{rankTitle}</span>
              <span className="text-[10px] font-bold text-[var(--text-primary)] bg-[var(--bg-secondary)] px-1.5 py-0.2 rounded border border-[var(--border-default)]">
                {rankTier}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
              <strong className="text-[var(--text-primary)] font-bold">{totalXp.toLocaleString()} Total XP</strong>
              <span className="mx-1 text-[var(--text-muted)]">•</span>
              <span>{summary.completionPercentage}% Badges</span>
            </p>
          </div>
        </div>
      </div>

      {/* 2. Level Progress Section (Hero Card) */}
      <Card className="p-6 sm:p-8 bg-[var(--bg-cream)] border-[var(--border-default)] shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="relative w-20 h-20 rounded-2xl bg-[var(--bg-cream)] flex flex-col items-center justify-center text-[var(--text-primary)] shadow-xl shadow-sm shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)]">Level</span>
              <span className="text-3xl font-black">{level}</span>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] tracking-tight">{rankTitle}</h2>
                <Badge variant="purple">Rank {rankTier}</Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Total Balance: <strong className="text-[var(--text-primary)] font-bold">{totalXp.toLocaleString()} XP</strong>
                <span className="mx-1.5 text-[var(--text-muted)]">•</span>
                <span>Weekly XP: +{xpData?.weeklyXp ?? 0}</span>
                <span className="mx-1.5 text-[var(--text-muted)]">•</span>
                <span>Today: +{xpData?.dailyXp ?? 0}</span>
              </p>
            </div>
          </div>

          <div className="sm:text-right shrink-0">
            <span className="text-xs font-semibold text-[var(--text-secondary)] block">
              Next Milestone: Level {level + 1}
            </span>
            <p className="text-sm font-bold text-[var(--text-primary)] mt-0.5">
              {xpToNextLevel} XP needed ({levelProgressPercentage}% in current level)
            </p>
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-[var(--border-default)] space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[var(--text-secondary)]">Level {level} Progress</span>
            <span className="text-[var(--text-primary)] font-bold">
              {currentLevelXp} / {levelInterval} XP
            </span>
          </div>
          <ProgressBar value={levelProgressPercentage} color="bg-[var(--decor-tan)]" height="h-2" />
        </div>

        <div className="mt-6 pt-4 border-t border-[var(--border-default)] grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
            <span>+10 XP per habit check-in</span>
          </div>
          <div className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
            <span>+5 XP per completed task</span>
          </div>
          <div className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
            <span>+1 XP per 5m focus (60/day cap)</span>
          </div>
          <div className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
            <span>+50–250 XP per milestone badge</span>
          </div>
        </div>
      </Card>

      {/* 3. Achievement Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="Total Achievements"
          value={summary.totalAchievements}
          subtitle="Available badges"
          icon={Trophy}
          iconColor="text-[var(--text-primary)]"
        />
        <StatCard
          title="Unlocked Badges"
          value={summary.unlockedCount}
          subtitle={`${summary.completionPercentage}% completion rate`}
          icon={CheckCircle2}
          iconColor="text-[var(--text-primary)]"
        />
        <StatCard
          title="Locked Badges"
          value={summary.lockedCount}
          subtitle="Pending unlocks"
          icon={Lock}
          iconColor="text-[var(--text-muted)]"
        />
        <StatCard
          title="Badge XP Earned"
          value={`${summary.totalXpFromBadges} XP`}
          subtitle="From completed milestones"
          icon={Sparkles}
          iconColor="text-[var(--text-primary)]"
        />
      </div>

      {/* 4. Category Filters, Search & Sorting Bar */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id
            const count = categoryCounts[cat.id] || 0
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--accent-primary)] text-[var(--text-secondary)] font-bold shadow-md shadow-sm'
                    : 'bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-default)]'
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

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search achievements by title, description, or requirement..."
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
              <option value="recently_unlocked">Recently Unlocked</option>
              <option value="xp_desc">XP Reward (Highest First)</option>
              <option value="progress">Progress (Closest to Unlock)</option>
              <option value="title">Title (A-Z)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 5. Achievement Cards Grid */}
      {filteredAchievements.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAchievements.map((ach) => {
            const Icon = getBadgeIcon(ach.icon)
            return (
              <Card
                key={ach.key}
                onClick={() => setSelectedAchievement(ach)}
                className={`p-5 flex flex-col justify-between transition-all duration-200 cursor-pointer relative group ${
                  ach.unlocked
                    ? 'border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-default)] hover:bg-[var(--bg-surface)] shadow-sm'
                    : 'border-[var(--border-default)] bg-[var(--bg-secondary)] opacity-75 hover:opacity-100 hover:border-[var(--border-default)]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div
                      className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                        ach.unlocked
                          ? 'bg-[var(--bg-cream)] text-[var(--text-primary)] border border-[var(--border-default)] shadow-md shadow-sm'
                          : 'bg-[var(--bg-secondary)] text-[var(--text-muted)] border border-[var(--border-default)]'
                      }`}
                    >
                      {ach.unlocked ? <Icon className="w-6 h-6" /> : <Lock className="w-5 h-5" />}
                    </div>

                    <Badge
                      variant={ach.unlocked ? 'emerald' : 'default'}
                      size="sm"
                      className={ach.unlocked ? 'font-bold' : 'text-[var(--text-secondary)]'}
                    >
                      +{ach.xpAwarded} XP
                    </Badge>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className={`font-bold text-sm tracking-tight ${
                          ach.unlocked ? 'text-[var(--text-primary)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {ach.title}
                      </h3>
                      <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] bg-[var(--bg-surface)] px-1.5 py-0.5 rounded border border-[var(--border-default)]">
                        {ach.category}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {ach.description}
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-[var(--border-default)]">
                  {ach.unlocked ? (
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[var(--text-primary)] font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Unlocked
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {ach.unlockedAt ? new Date(ach.unlockedAt).toLocaleDateString() : '—'}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-medium">
                        <span className="text-[var(--text-secondary)]">
                          {ach.currentValue} / {ach.target} {ach.unit}
                        </span>
                        <span className="text-[var(--text-primary)] font-bold">{ach.progress}%</span>
                      </div>
                      <ProgressBar value={ach.progress} color="bg-[var(--decor-tan)]" height="h-1.5" />
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={Trophy}
          title="No achievements match your filter"
          description={
            searchQuery || selectedCategory !== 'all'
              ? 'No achievements matched your current query or category filter. Try clearing your search.'
              : 'Keep studying and executing daily habits to unlock consistency milestones.'
          }
          actionLabel={searchQuery || selectedCategory !== 'all' ? 'Reset Filters' : undefined}
          onAction={() => {
            setSearchQuery('')
            setSelectedCategory('all')
          }}
        />
      )}

      {/* 6. XP Ledger Transaction History */}
      <div className="space-y-4 pt-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[var(--text-primary)] tracking-tight">XP Transaction History</h3>
            <p className="text-xs text-[var(--text-secondary)]">Append-only audit ledger of verified student point awards</p>
          </div>
          <Badge variant="default">Immutable Ledger</Badge>
        </div>

        <Card className="p-0 overflow-hidden bg-[var(--bg-surface)] border-[var(--border-default)]">
          {xpHistory.length > 0 ? (
            <div className="divide-y divide-[var(--border-subtle)]">
              {xpHistory.map((item) => {
                const isNegative = item.xpDelta < 0
                return (
                  <div
                    key={item.id}
                    className="p-4 flex items-center justify-between text-xs hover:bg-[var(--bg-secondary)] transition-colors"
                  >
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold shrink-0 border ${
                          isNegative
                            ? 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-primary)]'
                            : 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)]'
                        }`}
                      >
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-semibold text-[var(--text-primary)] text-sm">
                          {formatLedgerReason(item)}
                        </span>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          {formatTimestamp(item.createdAt)} • {item.localDate}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`font-extrabold text-sm ${
                        isNegative ? 'text-[var(--text-primary)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {item.xpDelta >= 0 ? `+${item.xpDelta}` : item.xpDelta} XP
                    </span>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-[var(--text-secondary)]">
              No XP transactions recorded yet. Complete a habit check-in, task, or focus session to start earning XP.
            </div>
          )}
        </Card>
      </div>

      {/* 7. ACHIEVEMENT DETAIL MODAL */}
      <Modal
        isOpen={!!selectedAchievement}
        onClose={() => setSelectedAchievement(null)}
        title={selectedAchievement ? selectedAchievement.title : 'Achievement Details'}
      >
        {selectedAchievement && (
          <div className="space-y-5">
            <div className="p-5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center gap-4">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                  selectedAchievement.unlocked
                    ? 'bg-[var(--bg-cream)] text-[var(--text-primary)] border border-[var(--border-default)] shadow-lg'
                    : 'bg-[var(--bg-secondary)] text-[var(--text-muted)] border border-[var(--border-default)]'
                }`}
              >
                {selectedAchievement.unlocked ? (
                  React.createElement(getBadgeIcon(selectedAchievement.icon), { className: 'w-7 h-7' })
                ) : (
                  <Lock className="w-6 h-6" />
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-[var(--text-primary)] text-base">
                    {selectedAchievement.title}
                  </h3>
                  <Badge variant={selectedAchievement.unlocked ? 'emerald' : 'default'} size="sm">
                    +{selectedAchievement.xpAwarded} XP
                  </Badge>
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-1 capitalize">
                  Category: {selectedAchievement.category}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] block mb-1">
                  Description
                </span>
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  {selectedAchievement.description}
                </p>
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] block mb-1">
                  Unlock Requirement
                </span>
                <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] flex items-center gap-2">
                  <Info className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
                  <span>{selectedAchievement.requirement}</span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              {selectedAchievement.unlocked ? (
                <div className="p-3.5 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-[var(--text-primary)] font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Unlocked & Claimed</span>
                  </div>
                  <span className="text-[var(--text-secondary)]">
                    {formatTimestamp(selectedAchievement.unlockedAt)}
                  </span>
                </div>
              ) : (
                <div className="space-y-2 p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">
                      Current Progress ({selectedAchievement.currentValue || 0} / {selectedAchievement.target} {selectedAchievement.unit || ''})
                    </span>
                    <span className="text-[var(--text-primary)] font-bold">{selectedAchievement.progress}%</span>
                  </div>
                  <ProgressBar value={selectedAchievement.progress} color="bg-[var(--decor-tan)]" size="md" />
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--border-default)] flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => setSelectedAchievement(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Achievements
