import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  MapPin,
  Calendar,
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
  AlertCircle,
  Loader2
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import { ProgressBar } from '../components/ui/ProgressBar.jsx'
import { usersApi, achievementsApi, xpApi, getApiErrorMessage } from '../services/api.js'

const getInitials = (name = '') => {
  return (
    name
      .split(' ')
      .map((n) => n[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'ST'
  )
}

export const Profile = () => {
  const [profileData, setProfileData] = useState(null)
  const [recentAchievements, setRecentAchievements] = useState([])
  const [xpHistory, setXpHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saveMessage, setSaveMessage] = useState('')

  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [modalError, setModalError] = useState('')
  const [editForm, setEditForm] = useState({
    displayName: '',
    username: '',
    bio: '',
    institution: '',
    degree: '',
    academicYear: ''
  })

  useEffect(() => {
    let cancelled = false
    Promise.all([
      usersApi.getProfile(),
      achievementsApi.list().catch(() => null),
      xpApi.getSummary({ limit: 5 }).catch(() => null)
    ])
      .then(([profRes, achRes, xpRes]) => {
        if (cancelled) return
        setProfileData(profRes.data?.data || null)
        setRecentAchievements(achRes?.data?.data?.recentUnlocks || [])
        setXpHistory(xpRes?.data?.data?.history || [])
        setError('')
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Failed to load profile.'))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const openEditModal = () => {
    const u = profileData?.user
    if (!u) return
    setModalError('')
    setEditForm({
      displayName: u.displayName || '',
      username: u.username || '',
      bio: u.bio || '',
      institution: u.institution || '',
      degree: u.degree || '',
      academicYear: u.academicYear || ''
    })
    setIsEditModalOpen(true)
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault()
    if (savingProfile) return
    const cleanName = editForm.displayName.trim()
    const cleanUsername = editForm.username.trim().toLowerCase()
    if (cleanName.length < 2) {
      setModalError('Display name must be at least 2 characters.')
      return
    }
    if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
      setModalError('Username must be 3–24 lowercase letters, numbers, or underscores.')
      return
    }

    setSavingProfile(true)
    setModalError('')
    try {
      const res = await usersApi.updateProfile({
        displayName: cleanName,
        username: cleanUsername,
        bio: editForm.bio.trim(),
        institution: editForm.institution.trim(),
        degree: editForm.degree.trim(),
        academicYear: editForm.academicYear.trim()
      })
      const updatedUser = res.data?.data?.user
      if (updatedUser) {
        setProfileData((prev) => (prev ? { ...prev, user: updatedUser } : prev))
      }
      setIsEditModalOpen(false)
      setSaveMessage('Profile updated and saved to your account.')
      setTimeout(() => setSaveMessage(''), 3500)
    } catch (err) {
      setModalError(getApiErrorMessage(err, 'Failed to update profile.'))
    } finally {
      setSavingProfile(false)
    }
  }

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-[var(--text-secondary)] gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--text-primary)]" />
        <p className="text-sm font-medium">Getting things ready...</p>
      </div>
    )
  }

  const user = profileData?.user
  const stats = profileData?.stats || {}
  const entitlement = profileData?.entitlement || {}

  if (!user) {
    return (
      <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-primary)]">
        {error || 'Unable to load profile.'}
      </div>
    )
  }

  const visibilityIcon =
    user.visibility === 'public' ? Globe : user.visibility === 'friends' ? Users : Lock

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {saveMessage && (
        <div className="p-3.5 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] flex items-center gap-2 text-xs text-[var(--text-primary)] font-semibold">
          <Check className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
          <span>{saveMessage}</span>
        </div>
      )}

      {/* 1. Profile Header Card */}
      <Card className="p-6 sm:p-8 bg-[var(--bg-cream)] border-[var(--border-default)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-5">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.displayName}
                className="w-20 h-20 rounded-2xl object-cover border-2 border-[var(--border-default)] shrink-0"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-[var(--bg-cream)] border-2 border-[var(--border-default)] flex items-center justify-center text-2xl font-black text-[var(--text-primary)] shrink-0">
                {getInitials(user.displayName)}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-extrabold text-[var(--text-primary)] tracking-tight">
                  {user.displayName}
                </h1>
                <Badge variant={entitlement.isPremium ? 'emerald' : 'default'} size="sm">
                  {entitlement.isPremium ? entitlement.planName : 'Free Plan'}
                </Badge>
                <Badge variant="purple" size="sm">
                  Lv.{stats.level || 1} • {stats.rankTier || 'Tier I'}
                </Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)] font-medium">
                @{user.username} • {stats.rankTitle || 'Starter'} ({(stats.totalXp || 0).toLocaleString()} XP)
              </p>
              {user.bio && (
                <p className="text-xs sm:text-sm text-[var(--text-primary)] max-w-xl leading-relaxed pt-1">
                  {user.bio}
                </p>
              )}
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            icon={Edit2}
            onClick={openEditModal}
            className="self-start sm:self-center shrink-0"
          >
            Edit Profile
          </Button>
        </div>

        {/* Level Progress Bar */}
        <div className="mt-6 pt-5 border-t border-[var(--border-default)] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)] font-medium">
              Level {stats.level || 1} Progress
            </span>
            <span className="text-[var(--text-primary)] font-bold">
              {stats.xpToNextLevel ?? 200} XP to Level {(stats.level || 1) + 1}
            </span>
          </div>
          <ProgressBar value={stats.progressPercentage || 0} color="bg-[var(--decor-tan)]" height="h-2" />
        </div>
      </Card>

      {/* 2. Profile Information & Productivity Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 bg-[var(--bg-surface)] border-[var(--border-default)] space-y-4">
          <h2 className="text-base font-bold text-[var(--text-primary)] border-b border-[var(--border-default)] pb-3">
            Academic & Account Information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-[var(--text-muted)] block">Display Name</span>
              <span className="text-[var(--text-primary)] font-semibold mt-0.5 block">{user.displayName}</span>
            </div>
            <div>
              <span className="text-[var(--text-muted)] block">Username</span>
              <span className="text-[var(--text-primary)] font-semibold mt-0.5 block">@{user.username}</span>
            </div>
            <div>
              <span className="text-[var(--text-muted)] block">Email</span>
              <span className="text-[var(--text-primary)] font-semibold mt-0.5 block">{user.email}</span>
            </div>
            <div>
              <span className="text-[var(--text-muted)] block flex items-center gap-1">
                <MapPin className="w-3 h-3" /> Timezone
              </span>
              <span className="text-[var(--text-primary)] font-semibold mt-0.5 block">{user.timezone}</span>
            </div>
            <div>
              <span className="text-[var(--text-muted)] block flex items-center gap-1">
                <Building2 className="w-3 h-3" /> Institution
              </span>
              <span className="text-[var(--text-primary)] font-semibold mt-0.5 block">
                {user.institution || 'Not specified'}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-muted)] block flex items-center gap-1">
                <GraduationCap className="w-3 h-3" /> Course / Degree
              </span>
              <span className="text-[var(--text-primary)] font-semibold mt-0.5 block">
                {user.degree || 'Not specified'}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-muted)] block">Academic Year</span>
              <span className="text-[var(--text-primary)] font-semibold mt-0.5 block">
                {user.academicYear || 'Not specified'}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-muted)] block flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Joined
              </span>
              <span className="text-[var(--text-primary)] font-semibold mt-0.5 block">
                {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-default)] flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)] flex items-center gap-1.5">
              {React.createElement(visibilityIcon, { className: 'w-3.5 h-3.5 text-[var(--text-primary)]' })}
              Profile Visibility: <strong className="text-[var(--text-primary)] capitalize">{user.visibility}</strong>
            </span>
            <Link to="/settings" className="text-[var(--text-primary)] hover:underline">
              Manage in Settings
            </Link>
          </div>
        </Card>

        <Card className="p-6 bg-[var(--bg-surface)] border-[var(--border-default)] space-y-4">
          <h2 className="text-base font-bold text-[var(--text-primary)] border-b border-[var(--border-default)] pb-3">
            Productivity Snapshot
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
              <span className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                Habits Completed
              </span>
              <p className="text-xl font-black text-[var(--text-primary)] mt-1">{stats.habitsCompleted ?? 0}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
              <span className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                Tasks Completed
              </span>
              <p className="text-xl font-black text-[var(--text-primary)] mt-1">{stats.tasksCompleted ?? 0}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
              <span className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                Total Focus Time
              </span>
              <p className="text-xl font-black text-[var(--text-primary)] mt-1">{stats.totalFocusMinutes ?? 0}m</p>
            </div>
            <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
              <span className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                Badges Unlocked
              </span>
              <p className="text-xl font-black text-[var(--text-primary)] mt-1">{stats.achievementsUnlocked ?? 0}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* 3. Achievements Preview & Recent XP Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 bg-[var(--bg-surface)] border-[var(--border-default)] space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
            <h2 className="text-base font-bold text-[var(--text-primary)]">Unlocked Achievements</h2>
            <Link to="/achievements" className="text-xs text-[var(--text-primary)] hover:underline flex items-center gap-1">
              View All <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {recentAchievements.length > 0 ? (
            <div className="space-y-2.5">
              {recentAchievements.slice(0, 4).map((ach) => (
                <div
                  key={ach.key}
                  className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between text-xs"
                >
                  <span className="font-semibold text-[var(--text-primary)]">{ach.title}</span>
                  <Badge variant="emerald" size="sm">+{ach.xpAwarded} XP</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)] py-4">
              No badges unlocked yet. Complete daily habits, tasks, or focus blocks to earn achievements.
            </p>
          )}
        </Card>

        <Card className="p-6 bg-[var(--bg-surface)] border-[var(--border-default)] space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
            <h2 className="text-base font-bold text-[var(--text-primary)]">Recent XP Activity</h2>
            <Sparkles className="w-4 h-4 text-[var(--text-primary)]" />
          </div>
          {xpHistory.length > 0 ? (
            <div className="space-y-2.5">
              {xpHistory.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-semibold text-[var(--text-primary)] capitalize">
                      {item.reason.replace(/_/g, ' ')}
                    </span>
                    <p className="text-[11px] text-[var(--text-muted)]">{item.localDate}</p>
                  </div>
                  <span className={`font-bold ${item.xpDelta >= 0 ? 'text-[var(--text-primary)]' : 'text-[var(--text-primary)]'}`}>
                    {item.xpDelta >= 0 ? `+${item.xpDelta}` : item.xpDelta} XP
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)] py-4">
              No recent XP events recorded yet.
            </p>
          )}
        </Card>
      </div>

      {/* EDIT PROFILE MODAL */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title="Edit Student Profile"
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          {modalError && (
            <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center gap-2 text-xs text-[var(--text-primary)]">
              <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-primary)]" />
              <span>{modalError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] mb-1">Display Name</label>
              <input
                type="text"
                required
                value={editForm.displayName}
                onChange={(e) => setEditForm({ ...editForm, displayName: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] mb-1">Username</label>
              <input
                type="text"
                required
                value={editForm.username}
                onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--text-primary)] mb-1">Bio</label>
            <textarea
              rows={2}
              maxLength={200}
              value={editForm.bio}
              onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
              className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)] resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] mb-1">Institution</label>
              <input
                type="text"
                value={editForm.institution}
                onChange={(e) => setEditForm({ ...editForm, institution: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] mb-1">Degree</label>
              <input
                type="text"
                value={editForm.degree}
                onChange={(e) => setEditForm({ ...editForm, degree: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] mb-1">Academic Year</label>
              <input
                type="text"
                value={editForm.academicYear}
                onChange={(e) => setEditForm({ ...editForm, academicYear: e.target.value })}
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-default)] flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setIsEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={savingProfile}>
              {savingProfile ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

export default Profile
