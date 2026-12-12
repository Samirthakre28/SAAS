import React, { useState, useMemo } from 'react'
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
  Info
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import { StatCard } from '../components/ui/StatCard.jsx'
import { ProgressBar } from '../components/ui/ProgressBar.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import {
  mockUser,
  mockAchievements,
  mockXpLedgerHistory
} from '../data/mockData.js'

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'habits', label: 'Habits' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'focus', label: 'Focus' },
  { id: 'streaks', label: 'Streaks' },
  { id: 'milestones', label: 'Milestones' }
]

export const Achievements = () => {
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('recently_unlocked') // 'recently_unlocked' | 'xp_desc' | 'progress' | 'title'
  const [selectedAchievement, setSelectedAchievement] = useState(null)

  // Map icon name to Lucide icon component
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

  // Achievement Summary Statistics
  const totalAchievements = mockAchievements.length
  const unlockedAchievements = mockAchievements.filter((a) => a.unlocked).length
  const lockedAchievements = totalAchievements - unlockedAchievements
  const completionPercentage = totalAchievements > 0
    ? Math.round((unlockedAchievements / totalAchievements) * 100)
    : 0

  const totalXpFromBadges = mockAchievements
    .filter((a) => a.unlocked)
    .reduce((acc, curr) => acc + curr.xpAwarded, 0)

  // Level Progression Math
  // Level 8 threshold: 2400 XP. Level 9 threshold: 3300 XP. Interval: 900 XP.
  const currentLevelFloor = 2400
  const nextLevelCeil = 3300
  const levelInterval = nextLevelCeil - currentLevelFloor
  const currentLevelEarnedXp = mockUser.totalXp - currentLevelFloor
  const xpNeededForNextLevel = Math.max(0, nextLevelCeil - mockUser.totalXp)
  const levelProgressPercentage = Math.min(100, Math.round((currentLevelEarnedXp / levelInterval) * 100))

  // Filter & Sort Logic
  const filteredAchievements = useMemo(() => {
    return mockAchievements
      .filter((ach) => {
        const matchesCategory =
          selectedCategory === 'all' || ach.category?.toLowerCase() === selectedCategory.toLowerCase()
        const matchesSearch =
          ach.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          ach.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (ach.requirement && ach.requirement.toLowerCase().includes(searchQuery.toLowerCase()))
        return matchesCategory && matchesSearch
      })
      .sort((a, b) => {
        if (sortBy === 'recently_unlocked') {
          // Unlocked first, then by date descending, then locked by progress descending
          if (a.unlocked && !b.unlocked) return -1
          if (!a.unlocked && b.unlocked) return 1
          if (a.unlocked && b.unlocked) {
            return (b.unlockedAt || '').localeCompare(a.unlockedAt || '')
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
  }, [selectedCategory, searchQuery, sortBy])

  // Category Counts
  const categoryCounts = useMemo(() => {
    const counts = { all: mockAchievements.length }
    CATEGORIES.forEach((c) => {
      if (c.id !== 'all') {
        counts[c.id] = mockAchievements.filter((a) => a.category?.toLowerCase() === c.id).length
      }
    })
    return counts
  }, [])

  return (
    <div className="space-y-8 pb-12 animate-in fade-in duration-150">
      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
              Gamification & Rank
            </span>
            <span className="text-xs text-slate-500">{completionPercentage}% Unlocked</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Achievements</h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Celebrate consistency, effort, and meaningful progress.
          </p>
        </div>

        {/* Current XP & Level Quick Pill */}
        <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex items-center gap-3 self-start sm:self-auto shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white font-black text-sm shadow-md">
            L{mockUser.level}
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-white">Consistent Scholar</span>
              <span className="text-[10px] font-bold text-purple-400 bg-purple-500/10 px-1.5 py-0.2 rounded border border-purple-500/20">
                Tier IV
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              <strong className="text-amber-400 font-bold">{mockUser.totalXp.toLocaleString()} Total XP</strong>
              <span className="mx-1 text-slate-600">•</span>
              <span>{completionPercentage}% Badges</span>
            </p>
          </div>
        </div>
      </div>

      {/* 2. Level Progress Section (Hero Card) */}
      <Card className="p-6 sm:p-8 bg-gradient-to-r from-slate-900 via-slate-900/90 to-purple-950/30 border-purple-500/20 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            {/* Hexagon/Rounded Level Emblem */}
            <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-500 flex flex-col items-center justify-center text-white shadow-xl shadow-purple-500/25 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-widest text-purple-200">Level</span>
              <span className="text-3xl font-black">{mockUser.level}</span>
            </div>

            <div>
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">Consistent Scholar</h2>
                <Badge variant="purple">Rank Tier IV</Badge>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Total Balance: <strong className="text-white font-bold">{mockUser.totalXp.toLocaleString()} XP</strong>
                <span className="mx-1.5 text-slate-600">•</span>
                <span>Active Rank Position #{mockUser.level}</span>
              </p>
            </div>
          </div>

          <div className="sm:text-right shrink-0">
            <span className="text-xs font-semibold text-slate-400 block">
              Next Milestone: Level {mockUser.level + 1}
            </span>
            <p className="text-sm font-bold text-purple-300 mt-0.5">
              {xpNeededForNextLevel} XP needed ({levelProgressPercentage}% in current level)
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-6 pt-6 border-t border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-400">Level {mockUser.level} Progress</span>
            <span className="text-purple-300 font-bold">
              {currentLevelEarnedXp} / {levelInterval} XP
            </span>
          </div>
          <ProgressBar progress={levelProgressPercentage} color="purple" size="md" />
        </div>

        {/* Explanation of how XP is earned */}
        <div className="mt-6 pt-4 border-t border-slate-800/60 grid grid-cols-2 md:grid-cols-4 gap-2.5 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>+10 XP per habit check-in</span>
          </div>
          <div className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span>+5 XP per completed task</span>
          </div>
          <div className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>+10 XP per 25m focus block</span>
          </div>
          <div className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-purple-400 shrink-0" />
            <span>+50–750 XP per milestone badge</span>
          </div>
        </div>
      </Card>

      {/* 3. Achievement Summary KPI Cards (4 Cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="Total Achievements"
          value={totalAchievements}
          subtitle="Available badges"
          icon={Trophy}
          iconColor="text-purple-400"
        />
        <StatCard
          title="Unlocked Badges"
          value={unlockedAchievements}
          subtitle={`${completionPercentage}% completion rate`}
          icon={CheckCircle2}
          iconColor="text-emerald-400"
        />
        <StatCard
          title="Locked Badges"
          value={lockedAchievements}
          subtitle="Pending unlocks"
          icon={Lock}
          iconColor="text-slate-500"
        />
        <StatCard
          title="Badge XP Earned"
          value={`${totalXpFromBadges} XP`}
          subtitle="From completed milestones"
          icon={Sparkles}
          iconColor="text-amber-400"
        />
      </div>

      {/* 4. Category Filters, Search & Sorting Bar */}
      <div className="space-y-3 pt-2">
        {/* Category Filter Pills */}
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
                    ? 'bg-emerald-500 text-slate-950 font-bold shadow-md shadow-emerald-500/20'
                    : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    isSelected ? 'bg-slate-950/20 text-slate-950 font-extrabold' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {/* Search & Sort Controls Row */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search achievements by title, description, or requirement..."
              className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white text-xs"
              >
                Clear
              </button>
            )}
          </div>

          {/* Sort Selector */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
              <span>Sort:</span>
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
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
                key={ach.id}
                onClick={() => setSelectedAchievement(ach)}
                className={`p-5 flex flex-col justify-between transition-all duration-200 cursor-pointer relative group ${
                  ach.unlocked
                    ? 'border-slate-800 bg-slate-900/60 hover:border-emerald-500/50 hover:bg-slate-900/80 shadow-sm'
                    : 'border-slate-800/40 bg-slate-950/40 opacity-75 hover:opacity-100 hover:border-slate-700'
                }`}
              >
                <div>
                  {/* Top Bar: Icon + Category + XP Badge */}
                  <div className="flex items-center justify-between mb-3.5">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center transition-all ${
                        ach.unlocked
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 group-hover:scale-105 shadow-sm'
                          : 'bg-slate-800/80 text-slate-500 border border-slate-700/50'
                      }`}
                    >
                      {ach.unlocked ? <Icon className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge variant="default" size="sm" className="capitalize">
                        {ach.category}
                      </Badge>
                      <Badge variant={ach.unlocked ? 'emerald' : 'default'} size="sm">
                        +{ach.xpAwarded} XP
                      </Badge>
                    </div>
                  </div>

                  {/* Title & Description */}
                  <h4 className="font-bold text-white text-base tracking-tight mb-1">{ach.title}</h4>
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed mb-3">
                    {ach.description}
                  </p>
                </div>

                {/* Bottom Row: Unlocked Status or Progress Indicator */}
                <div className="pt-3 border-t border-slate-800/80">
                  {ach.unlocked ? (
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Unlocked</span>
                      </div>
                      <span className="text-[11px] text-slate-500">{ach.unlockedAt}</span>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] text-slate-400 font-medium">
                        <span>Progress: {ach.currentMetric || 0} / {ach.targetMetric || 100} {ach.unit || ''}</span>
                        <span className="font-bold text-slate-300">{ach.progress}%</span>
                      </div>
                      <ProgressBar progress={ach.progress} color="purple" size="sm" />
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
          title="No achievements found"
          description={
            searchQuery || selectedCategory !== 'all'
              ? `No achievements matched your current query or category filter. Try clearing your search.`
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
            <h3 className="text-base font-bold text-white tracking-tight">XP Transaction History</h3>
            <p className="text-xs text-slate-400">Append-only audit ledger of verified student point awards</p>
          </div>
          <Badge variant="default">Immutable Ledger</Badge>
        </div>

        <Card className="p-0 overflow-hidden bg-slate-900/60 border-slate-800">
          <div className="divide-y divide-slate-800/80">
            {mockXpLedgerHistory.map((item) => (
              <div
                key={item.id}
                className="p-4 flex items-center justify-between text-xs hover:bg-slate-800/30 transition-colors"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-semibold text-white text-sm">{item.reason}</span>
                    <p className="text-[11px] text-slate-500 mt-0.5">{item.time}</p>
                  </div>
                </div>

                <span className="font-extrabold text-emerald-400 text-sm">
                  +{item.delta} XP
                </span>
              </div>
            ))}
          </div>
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
            {/* Modal Hero Banner */}
            <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-4">
              <div
                className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                  selectedAchievement.unlocked
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-lg'
                    : 'bg-slate-800 text-slate-500 border border-slate-700'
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
                  <h3 className="font-extrabold text-white text-base">
                    {selectedAchievement.title}
                  </h3>
                  <Badge variant={selectedAchievement.unlocked ? 'emerald' : 'default'} size="sm">
                    +{selectedAchievement.xpAwarded} XP
                  </Badge>
                </div>
                <p className="text-xs text-slate-400 mt-1 capitalize">
                  Category: {selectedAchievement.category}
                </p>
              </div>
            </div>

            {/* Description & Requirement */}
            <div className="space-y-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Description
                </span>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {selectedAchievement.description}
                </p>
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Unlock Requirement
                </span>
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs text-slate-300 flex items-center gap-2">
                  <Info className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{selectedAchievement.requirement}</span>
                </div>
              </div>
            </div>

            {/* Status Section */}
            <div className="pt-2">
              {selectedAchievement.unlocked ? (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Unlocked & Claimed</span>
                  </div>
                  <span className="text-slate-400">Date: {selectedAchievement.unlockedAt}</span>
                </div>
              ) : (
                <div className="space-y-2 p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium">
                      Current Progress ({selectedAchievement.currentMetric || 0} / {selectedAchievement.targetMetric || 100} {selectedAchievement.unit || ''})
                    </span>
                    <span className="text-purple-300 font-bold">{selectedAchievement.progress}%</span>
                  </div>
                  <ProgressBar progress={selectedAchievement.progress} color="purple" size="md" />
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-800 flex justify-end">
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
