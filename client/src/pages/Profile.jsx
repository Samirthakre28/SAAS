import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  MapPin,
  Calendar,
  Flame,
  Shield,
  Edit2,
  CheckCircle2,
  Lock,
  Globe,
  Users,
  Award,
  Clock,
  TrendingUp,
  GraduationCap,
  Building2,
  Sparkles,
  ArrowRight,
  Check,
  AlertCircle
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import {
  mockUser,
  mockProductivityScore,
  mockAchievements,
  mockXpLedgerHistory
} from '../data/mockData.js'

// Helper to extract initials safely
const getInitials = (name = '') => {
  return name
    .split(' ')
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'ST'
}

// Helper to mask demo email
const maskEmail = (email = '') => {
  const parts = email.split('@')
  if (parts.length !== 2) return email
  const name = parts[0]
  const maskedName = name.length > 2 ? `${name[0]}***${name[name.length - 1]}` : `${name}***`
  return `${maskedName}@${parts[1]}`
}

export const Profile = () => {
  const [user, setUser] = useState(mockUser)
  const [visibility, setVisibility] = useState(mockUser.visibility || 'friends')
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('')

  // Edit form state
  const [formData, setFormData] = useState({
    displayName: mockUser.displayName,
    username: mockUser.username,
    bio: mockUser.bio,
    avatarUrl: mockUser.avatarUrl,
    institution: mockUser.institution || '',
    degree: mockUser.degree || '',
    academicYear: mockUser.academicYear || ''
  })
  const [formErrors, setFormErrors] = useState({})

  // Open modal with current user state
  const handleOpenEditModal = () => {
    setFormData({
      displayName: user.displayName,
      username: user.username,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      institution: user.institution || '',
      degree: user.degree || '',
      academicYear: user.academicYear || ''
    })
    setFormErrors({})
    setIsEditModalOpen(true)
  }

  // Form validation & submission
  const handleSaveProfile = (e) => {
    e.preventDefault()
    const errors = {}

    if (!formData.displayName.trim()) {
      errors.displayName = 'Display name is required'
    } else if (formData.displayName.trim().length < 2) {
      errors.displayName = 'Display name must be at least 2 characters'
    }

    if (!formData.username.trim()) {
      errors.username = 'Username is required'
    } else if (!/^[a-zA-Z0-9_]{3,24}$/.test(formData.username.trim())) {
      errors.username = 'Username must be 3-24 characters (letters, numbers, underscore)'
    }

    if (formData.bio.length > 180) {
      errors.bio = 'Bio cannot exceed 180 characters'
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors)
      return
    }

    // Update local state
    setUser((prev) => ({
      ...prev,
      displayName: formData.displayName.trim(),
      username: formData.username.trim(),
      bio: formData.bio.trim(),
      avatarUrl: formData.avatarUrl.trim() || prev.avatarUrl,
      institution: formData.institution.trim() || prev.institution,
      degree: formData.degree.trim() || prev.degree,
      academicYear: formData.academicYear.trim() || prev.academicYear
    }))

    setIsEditModalOpen(false)
    setSaveSuccessMsg('Profile updated locally (Mock State)')
    setTimeout(() => {
      setSaveSuccessMsg('')
    }, 4000)
  }

  // Filter unlocked achievements for preview
  const unlockedAchievements = mockAchievements.filter((a) => a.unlocked).slice(0, 4)

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-10 animate-in fade-in duration-150">
      {/* Toast Alert for Local State Success */}
      {saveSuccessMsg && (
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs shadow-lg animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-semibold">{saveSuccessMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveSuccessMsg('')}
            className="text-emerald-400 hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      {/* =========================================================================
          1. PROFILE HEADER HERO CARD
      ========================================================================= */}
      <Card className="p-6 sm:p-8 relative overflow-hidden bg-gradient-to-r from-slate-900 via-slate-900/90 to-emerald-950/20 border-slate-800 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            {/* Avatar & Level Badge */}
            <div className="relative shrink-0">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.displayName}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-emerald-500/80 shadow-xl bg-slate-800"
                  onError={(e) => {
                    // Fallback to initials placeholder on broken link
                    e.currentTarget.style.display = 'none'
                    e.currentTarget.nextElementSibling.style.display = 'flex'
                  }}
                />
              ) : null}
              <div
                className={`w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-slate-950 font-black text-2xl items-center justify-center border-2 border-emerald-400/80 shadow-xl ${
                  user.avatarUrl ? 'hidden' : 'flex'
                }`}
              >
                {getInitials(user.displayName)}
              </div>

              <div className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-lg bg-emerald-500 text-slate-950 font-black text-xs shadow-md">
                Lv.{user.level}
              </div>
            </div>

            {/* Identity Info */}
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {user.displayName}
                </h1>
                <Badge variant="emerald" size="sm">
                  {user.subscriptionStatus === 'premium' ? 'Active Premium' : user.role}
                </Badge>
                {user.rank && (
                  <Badge variant="purple" size="sm">
                    {user.rank}
                  </Badge>
                )}
              </div>

              <p className="text-xs text-slate-400 font-medium">@{user.username}</p>

              {/* Bio */}
              <p className="text-xs text-slate-300 leading-relaxed mt-2.5 max-w-xl">
                {user.bio}
              </p>

              {/* Meta tags */}
              <div className="flex items-center gap-4 text-xs text-slate-400 mt-3 flex-wrap">
                <span className="flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-slate-500" />
                  {user.institution}
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-500" />
                  {user.timezone}
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  Joined {user.joinedDate}
                </span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
            <Button
              variant="primary"
              size="sm"
              icon={Edit2}
              onClick={handleOpenEditModal}
              className="w-full sm:w-auto"
            >
              Edit Profile
            </Button>
            <Link to="/settings" className="w-full sm:w-auto">
              <Button variant="outline" size="sm" className="w-full">
                Settings
              </Button>
            </Link>
          </div>
        </div>

        {/* Level XP Progress Bar */}
        <div className="mt-6 pt-5 border-t border-slate-800/80">
          <div className="flex items-center justify-between text-xs mb-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-white">Level {user.level} Progress</span>
              <span className="text-slate-400">({user.totalXp} Total XP)</span>
            </div>
            <span className="text-xs font-semibold text-emerald-400">
              {user.xpToNextLevel} XP needed for Level {user.level + 1}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-300"
              style={{
                width: `${Math.round(((user.totalXp % 500) / 500) * 100)}%`
              }}
            />
          </div>
        </div>
      </Card>

      {/* =========================================================================
          2. PROFILE & ACADEMIC INFORMATION
      ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Academic Profile */}
        <Card className="p-5 bg-slate-900 border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <GraduationCap className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-white text-sm">Academic Information</h3>
            </div>
            <Badge variant="default" size="sm">Active Student</Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Institution</span>
              <p className="text-xs font-bold text-white mt-0.5">{user.institution}</p>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Academic Year</span>
              <p className="text-xs font-bold text-white mt-0.5">{user.academicYear}</p>
            </div>
            <div className="sm:col-span-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Degree / Major</span>
              <p className="text-xs font-bold text-white mt-0.5">{user.degree}</p>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Student Role</span>
              <p className="text-xs font-bold text-slate-300 mt-0.5 capitalize">{user.role}</p>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Joined Semester</span>
              <p className="text-xs font-bold text-slate-300 mt-0.5">{user.joinedDate}</p>
            </div>
          </div>
        </Card>

        {/* Identity & Account Specs */}
        <Card className="p-5 bg-slate-900 border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
                <Shield className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-white text-sm">Account & Identity</h3>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">ID: {user.id}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Username</span>
              <p className="text-xs font-bold text-emerald-400 mt-0.5">@{user.username}</p>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Timezone</span>
              <p className="text-xs font-bold text-white mt-0.5">{user.timezone}</p>
            </div>
            <div className="sm:col-span-2">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Contact Email</span>
              <div className="flex items-center gap-2 mt-0.5">
                <p className="text-xs font-mono text-slate-300">{maskEmail(user.email)}</p>
                <span className="text-[10px] text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700/60">
                  Demo Data
                </span>
              </div>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Membership Plan</span>
              <p className="text-xs font-bold text-emerald-400 mt-0.5">{user.currentPlan}</p>
            </div>
            <div>
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Access Remaining</span>
              <p className="text-xs font-bold text-slate-300 mt-0.5">{user.daysRemaining} days left</p>
            </div>
          </div>
        </Card>
      </div>

      {/* =========================================================================
          3. PRODUCTIVITY SNAPSHOT (KEY EXECUTION METRICS)
      ========================================================================= */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Productivity Snapshot
            </h3>
          </div>
          <span className="text-xs text-slate-400">Week 10 Telemetry</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Productivity Score */}
          <Card className="p-3.5 bg-slate-900 border-slate-800 text-center">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Prod Score
            </span>
            <p className="text-2xl font-black text-white mt-1">
              {mockProductivityScore.overall}%
            </p>
            <p className="text-[10px] text-emerald-400 mt-0.5 font-semibold">Top 15%</p>
          </Card>

          {/* Weekly Habits */}
          <Card className="p-3.5 bg-slate-900 border-slate-800 text-center">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Habits Done
            </span>
            <p className="text-2xl font-black text-emerald-400 mt-1">
              {mockProductivityScore.components.habitConsistency.completed}/{mockProductivityScore.components.habitConsistency.eligible}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">88% weekly</p>
          </Card>

          {/* Weekly Tasks */}
          <Card className="p-3.5 bg-slate-900 border-slate-800 text-center">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Tasks Done
            </span>
            <p className="text-2xl font-black text-amber-400 mt-1">
              {mockProductivityScore.components.taskCompletion.completed}/{mockProductivityScore.components.taskCompletion.eligible}
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">80% completion</p>
          </Card>

          {/* Total Focus Time */}
          <Card className="p-3.5 bg-slate-900 border-slate-800 text-center">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Deep Work
            </span>
            <p className="text-2xl font-black text-blue-400 mt-1">194.5h</p>
            <p className="text-[10px] text-slate-400 mt-0.5">Lifetime logged</p>
          </Card>

          {/* Best Streak */}
          <Card className="p-3.5 bg-slate-900 border-slate-800 text-center">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Best Streak
            </span>
            <p className="text-2xl font-black text-orange-400 mt-1 flex items-center justify-center gap-1">
              <Flame className="w-4 h-4 fill-orange-400" />
              28d
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">Hydration habit</p>
          </Card>

          {/* Achievements */}
          <Card className="p-3.5 bg-slate-900 border-slate-800 text-center">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
              Badges
            </span>
            <p className="text-2xl font-black text-purple-400 mt-1 flex items-center justify-center gap-1">
              <Award className="w-4 h-4 text-purple-400" />
              {unlockedAchievements.length}/8
            </p>
            <p className="text-[10px] text-slate-400 mt-0.5">62.5% unlocked</p>
          </Card>
        </div>
      </div>

      {/* =========================================================================
          4. ACHIEVEMENTS PREVIEW & 5. RECENT ACTIVITY
      ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Achievements Preview */}
        <Card className="p-5 bg-slate-900 border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                  <Award className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm">Achievements Preview</h3>
                  <p className="text-[11px] text-slate-400">
                    {unlockedAchievements.length} of {mockAchievements.length} unlocked • +750 XP earned
                  </p>
                </div>
              </div>

              <Link
                to="/achievements"
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors"
              >
                View All
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4">
              {unlockedAchievements.map((ach) => (
                <div
                  key={ach.id}
                  className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700/80 transition-colors flex items-start gap-2.5"
                >
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <h4 className="text-xs font-bold text-white truncate">{ach.title}</h4>
                      <Badge variant="purple" size="sm">+{ach.xpAwarded} XP</Badge>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                      {ach.description}
                    </p>
                    <span className="text-[10px] text-slate-400 block mt-1">
                      Unlocked {ach.unlockedAt}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Next goal: Reach Level 10 with 85%+ score</span>
            <Link to="/achievements" className="text-emerald-400 hover:underline">
              Open Trophy Room
            </Link>
          </div>
        </Card>

        {/* Activity / Recent Milestones */}
        <Card className="p-5 bg-slate-900 border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm">Recent Activity</h3>
                  <p className="text-[11px] text-slate-400">Productivity ledger events</p>
                </div>
              </div>
              <Badge variant="default" size="sm">Live Logs</Badge>
            </div>

            {mockXpLedgerHistory.length > 0 ? (
              <div className="space-y-2 mt-4">
                {mockXpLedgerHistory.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-slate-950/40 border border-slate-800/60 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-medium text-slate-200 truncate">{item.reason}</p>
                        <span className="text-[10px] text-slate-400">{item.time}</span>
                      </div>
                    </div>
                    <Badge variant="emerald" size="sm" className="shrink-0 font-mono">
                      +{item.delta} XP
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-xs text-slate-400">
                No recent activity recorded yet.
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Verified audit trail</span>
            <span className="text-emerald-400 font-medium">All logged on-device</span>
          </div>
        </Card>
      </div>

      {/* =========================================================================
          PROFILE VISIBILITY & PRIVACY CONTROLS
      ========================================================================= */}
      <Card className="p-6 bg-slate-900 border-slate-800">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" />
            <h3 className="font-bold text-white text-base">Profile Visibility Policy</h3>
          </div>
          <Badge variant="emerald" size="sm">Local Setting</Badge>
        </div>

        <p className="text-xs text-slate-400 mb-5 leading-relaxed max-w-2xl">
          Student OS follows strict privacy defaults. Friends can see your weekly normalized score and level, but your specific habit names, task titles, and focus notes are strictly private.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              id: 'private',
              title: 'Private Only',
              desc: 'Hidden from friend searches and leaderboards.',
              icon: Lock
            },
            {
              id: 'friends',
              title: 'Friends Only (Default)',
              desc: 'Only confirmed connections see your weekly score.',
              icon: Users
            },
            {
              id: 'public',
              title: 'Public Campus',
              desc: 'Discoverable by classmates from your university.',
              icon: Globe
            }
          ].map((item) => {
            const Icon = item.icon
            const isSelected = visibility === item.id
            return (
              <div
                key={item.id}
                onClick={() => setVisibility(item.id)}
                className={`p-4 rounded-xl border cursor-pointer select-none transition-all ${
                  isSelected
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <Icon className="w-4 h-4" />
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                </div>
                <h4 className="font-bold text-white text-xs">{item.title}</h4>
                <p className="text-[11px] text-slate-400 mt-1">{item.desc}</p>
              </div>
            )
          })}
        </div>
      </Card>

      {/* =========================================================================
          6. EDIT PROFILE MODAL
      ========================================================================= */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Student Profile"
        subtitle="Update your student profile and academic details. Changes update the local mock state."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSaveProfile} className="space-y-4 p-6">
          {/* Display Name */}
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
              Display Name <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={formData.displayName}
              onChange={(e) => {
                setFormData({ ...formData, displayName: e.target.value })
                if (formErrors.displayName) {
                  setFormErrors({ ...formErrors, displayName: null })
                }
              }}
              placeholder="e.g. Alex Chen"
              className={`w-full bg-slate-950 border rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:ring-1 ${
                formErrors.displayName
                  ? 'border-rose-500/80 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-800 focus:border-emerald-500 focus:ring-emerald-500/20'
              }`}
            />
            {formErrors.displayName && (
              <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {formErrors.displayName}
              </p>
            )}
          </div>

          {/* Username */}
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
              Username <span className="text-rose-400">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-2.5 text-xs text-slate-400 font-mono">@</span>
              <input
                type="text"
                value={formData.username}
                onChange={(e) => {
                  setFormData({ ...formData, username: e.target.value })
                  if (formErrors.username) {
                    setFormErrors({ ...formErrors, username: null })
                  }
                }}
                placeholder="alexchen_ai"
                className={`w-full bg-slate-950 border rounded-xl pl-8 pr-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:ring-1 ${
                  formErrors.username
                    ? 'border-rose-500/80 focus:border-rose-500 focus:ring-rose-500/20'
                    : 'border-slate-800 focus:border-emerald-500 focus:ring-emerald-500/20'
                }`}
              />
            </div>
            {formErrors.username && (
              <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {formErrors.username}
              </p>
            )}
          </div>

          {/* Bio */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Student Bio
              </label>
              <span
                className={`text-[10px] font-mono ${
                  formData.bio.length > 180 ? 'text-rose-400 font-bold' : 'text-slate-400'
                }`}
              >
                {formData.bio.length} / 180
              </span>
            </div>
            <textarea
              rows={3}
              value={formData.bio}
              onChange={(e) => {
                setFormData({ ...formData, bio: e.target.value })
                if (formErrors.bio) {
                  setFormErrors({ ...formErrors, bio: null })
                }
              }}
              placeholder="Tell other students what you're studying and optimizing for..."
              className={`w-full bg-slate-950 border rounded-xl p-3 text-xs text-white focus:outline-none focus:ring-1 resize-none ${
                formErrors.bio
                  ? 'border-rose-500/80 focus:border-rose-500 focus:ring-rose-500/20'
                  : 'border-slate-800 focus:border-emerald-500 focus:ring-emerald-500/20'
              }`}
            />
            {formErrors.bio && (
              <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                {formErrors.bio}
              </p>
            )}
          </div>

          {/* Avatar URL */}
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
              Avatar Image URL
            </label>
            <input
              type="text"
              value={formData.avatarUrl}
              onChange={(e) => setFormData({ ...formData, avatarUrl: e.target.value })}
              placeholder="https://..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              Paste an image link or leave empty to use your initials.
            </p>
          </div>

          {/* College / Institution */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                Institution
              </label>
              <input
                type="text"
                value={formData.institution}
                onChange={(e) => setFormData({ ...formData, institution: e.target.value })}
                placeholder="e.g. IIT Delhi"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                Academic Year
              </label>
              <input
                type="text"
                value={formData.academicYear}
                onChange={(e) => setFormData({ ...formData, academicYear: e.target.value })}
                placeholder="e.g. Year 3 (Semester 5)"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Degree */}
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
              Degree / Major
            </label>
            <input
              type="text"
              value={formData.degree}
              onChange={(e) => setFormData({ ...formData, degree: e.target.value })}
              placeholder="e.g. B.Tech Computer Science & Engineering"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Actions */}
          <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsEditModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              icon={Check}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default Profile
