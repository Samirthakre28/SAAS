import React, { useState, useMemo, useEffect, useCallback } from 'react'
import {
  Users,
  Search,
  UserPlus,
  Check,
  X,
  Shield,
  Trophy,
  AlertCircle,
  UserCheck,
  Loader2
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { useGuestAuth } from '../hooks/useGuestAuth.js'
import { friendsApi, leaderboardApi, xpApi, getApiErrorMessage } from '../services/api.js'

const AvatarChip = ({ user, size = 'md' }) => {
  const dims = size === 'lg' ? 'w-14 h-14 text-lg' : size === 'sm' ? 'w-9 h-9 text-xs' : 'w-11 h-11 text-sm'
  if (user?.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt={user.displayName || user.username}
        className={`${dims} rounded-full object-cover border border-[var(--border-default)] shrink-0`}
      />
    )
  }
  const initial = (user?.displayName || user?.username || 'S').charAt(0).toUpperCase()
  return (
    <div
      className={`${dims} rounded-full bg-[var(--bg-cream)] border border-[var(--border-default)] flex items-center justify-center font-bold text-[var(--text-primary)] shrink-0`}
    >
      {initial}
    </div>
  )
}

export const Friends = () => {
  const { user: authUser, isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const { requireAuthOrPrompt } = useGuestAuth()
  const [activeTab, setActiveTab] = useState('friends') // 'friends' | 'leaderboard' | 'requests'
  const [leaderboardScope, setLeaderboardScope] = useState('friends') // 'friends' | 'global'

  const [friendsList, setFriendsList] = useState([])
  const [incomingRequests, setIncomingRequests] = useState([])
  const [outgoingRequests, setOutgoingRequests] = useState([])
  const [leaderboardData, setLeaderboardData] = useState(null)
  const [xpData, setXpData] = useState(null)

  const [loading, setLoading] = useState(true)
  const [leaderboardLoading, setLeaderboardLoading] = useState(false)
  const [error, setError] = useState('')
  const [actionBusyId, setActionBusyId] = useState(null)

  const [searchFriendQuery, setSearchFriendQuery] = useState('')
  const [isAddFriendModalOpen, setIsAddFriendModalOpen] = useState(false)
  const [addFriendSearchQuery, setAddFriendSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searchingUsers, setSearchingUsers] = useState(false)
  const [modalError, setModalError] = useState('')

  const [viewingProfile, setViewingProfile] = useState(null)
  const [friendToRemove, setFriendToRemove] = useState(null)

  const loadFriendsAndXp = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [friendsRes, xpRes] = await Promise.all([
        friendsApi.list(),
        xpApi.getSummary({ limit: 5 })
      ])
      const fData = friendsRes.data?.data || {}
      setFriendsList(fData.friends || [])
      setIncomingRequests(fData.incomingRequests || [])
      setOutgoingRequests(fData.outgoingRequests || [])
      setXpData(xpRes.data?.data || null)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load friends data.'))
    } finally {
      setLoading(false)
    }
  }, [])

  const loadLeaderboard = useCallback(async (scope) => {
    setLeaderboardLoading(true)
    try {
      const res = await leaderboardApi.getWeekly({ scope, limit: 50 })
      setLeaderboardData(res.data?.data || null)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load weekly leaderboard.'))
    } finally {
      setLeaderboardLoading(false)
    }
  }, [])

  useEffect(() => {
    if (isAuthLoading) return
    if (!isAuthenticated) {
      setFriendsList([])
      setIncomingRequests([])
      setOutgoingRequests([])
      setXpData(null)
      setLoading(false)
      return
    }
    let cancelled = false
    Promise.all([friendsApi.list(), xpApi.getSummary({ limit: 5 })])
      .then(([friendsRes, xpRes]) => {
        if (cancelled) return
        const fData = friendsRes.data?.data || {}
        setFriendsList(fData.friends || [])
        setIncomingRequests(fData.incomingRequests || [])
        setOutgoingRequests(fData.outgoingRequests || [])
        setXpData(xpRes.data?.data || null)
        setError('')
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Failed to load friends data.'))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [isAuthLoading, isAuthenticated])

  useEffect(() => {
    if (isAuthLoading || !isAuthenticated) {
      setLeaderboardData(null)
      setLeaderboardLoading(false)
      return
    }
    let cancelled = false
    leaderboardApi
      .getWeekly({ scope: leaderboardScope, limit: 50 })
      .then((res) => {
        if (!cancelled) {
          setLeaderboardData(res.data?.data || null)
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Failed to load weekly leaderboard.'))
        }
      })
      .finally(() => {
        if (!cancelled) setLeaderboardLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [leaderboardScope, isAuthLoading, isAuthenticated])

  useEffect(() => {
    if (!isAddFriendModalOpen) return
    const q = addFriendSearchQuery.trim().replace(/^@+/, '')
    if (q.length < 2) return
    let cancelled = false
    const timer = setTimeout(async () => {
      setSearchingUsers(true)
      setModalError('')
      try {
        const res = await friendsApi.search(q)
        if (!cancelled) {
          setSearchResults(res.data?.data?.users || [])
        }
      } catch (err) {
        if (!cancelled) {
          setModalError(getApiErrorMessage(err, 'Failed to search students.'))
        }
      } finally {
        if (!cancelled) setSearchingUsers(false)
      }
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [addFriendSearchQuery, isAddFriendModalOpen])

  const filteredFriends = useMemo(() => {
    if (!searchFriendQuery.trim()) return friendsList
    const q = searchFriendQuery.toLowerCase()
    return friendsList.filter(
      (f) =>
        (f.displayName || '').toLowerCase().includes(q) ||
        (f.username || '').toLowerCase().includes(q) ||
        (f.institution && f.institution.toLowerCase().includes(q))
    )
  }, [friendsList, searchFriendQuery])

  const handleAcceptRequest = async (reqItem) => {
    setActionBusyId(reqItem.friendshipId)
    setError('')
    try {
      await friendsApi.accept(reqItem.friendshipId)
      await Promise.all([loadFriendsAndXp(), loadLeaderboard(leaderboardScope)])
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to accept friend request.'))
    } finally {
      setActionBusyId(null)
    }
  }

  const handleDeclineRequest = async (friendshipId) => {
    setActionBusyId(friendshipId)
    setError('')
    try {
      await friendsApi.reject(friendshipId)
      await loadFriendsAndXp()
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to decline friend request.'))
    } finally {
      setActionBusyId(null)
    }
  }

  const handleCancelOutgoing = async (friendshipId) => {
    setActionBusyId(friendshipId)
    setError('')
    try {
      await friendsApi.cancel(friendshipId)
      await loadFriendsAndXp()
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to cancel outgoing request.'))
    } finally {
      setActionBusyId(null)
    }
  }

  const handleSendRequest = async (targetUser) => {
    setActionBusyId(targetUser.id)
    setModalError('')
    try {
      await friendsApi.sendRequest({ addresseeId: targetUser.id })
      setSearchResults((prev) =>
        prev.map((u) => (u.id === targetUser.id ? { ...u, relationshipStatus: 'outgoing_pending' } : u))
      )
      await loadFriendsAndXp()
    } catch (err) {
      setModalError(getApiErrorMessage(err, 'Unable to send friend request.'))
    } finally {
      setActionBusyId(null)
    }
  }

  const handleConfirmRemoveFriend = async () => {
    if (!friendToRemove) return
    setActionBusyId(friendToRemove.friendshipId)
    setError('')
    try {
      await friendsApi.remove(friendToRemove.friendshipId)
      setFriendToRemove(null)
      await Promise.all([loadFriendsAndXp(), loadLeaderboard(leaderboardScope)])
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to remove friend.'))
    } finally {
      setActionBusyId(null)
    }
  }

  const level = xpData?.level || 1
  const totalXp = xpData?.totalXp || 0
  const xpToNextLevel = xpData?.xpToNextLevel ?? 200
  const leaderboardEntries = leaderboardData?.entries || []
  const weekBounds = leaderboardData?.weekBounds

  if (loading && !xpData) {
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
            Friends &amp; Leaderboard
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Grow alongside good company.
          </p>
        </div>
        <EmptyState
          icon={Users}
          title="Grow alongside good company."
          description="Create a free account to connect with friends and follow weekly progress together."
          actionLabel="Create account"
          onAction={() => requireAuthOrPrompt({ type: 'ADD_FRIEND', route: '/friends', label: 'connect with friends and join leaderboards' })}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {error && (
        <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-3 text-xs text-[var(--text-primary)]">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-primary)]" />
            <span>{error}</span>
          </div>
          <Button variant="ghost" size="xs" onClick={loadFriendsAndXp}>
            Retry
          </Button>
        </div>
      )}

      {/* 1. Page Header with Current User XP and Level */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider bg-[var(--bg-cream)] border border-[var(--border-default)] px-2.5 py-0.5 rounded-full">
              Social Accountability
            </span>
            <span className="text-xs text-[var(--text-muted)]">Peer Motivation</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Friends & Leaderboard
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Stay accountable, celebrate progress, and grow together.
          </p>
        </div>

        <div className="p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] flex items-center gap-3 self-start sm:self-auto shadow-sm">
          <AvatarChip user={authUser} size="sm" />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-[var(--text-primary)]">
                {authUser?.displayName || authUser?.username || 'Student'}
              </span>
              <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-[var(--bg-cream)] text-[var(--text-primary)] border border-[var(--border-default)]">
                Level {level}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[var(--text-secondary)]">
              <span className="text-[var(--text-primary)] font-bold">{totalXp.toLocaleString()} XP</span>
              <span>•</span>
              <span className="text-[var(--text-secondary)]">{xpToNextLevel} XP to Lv.{level + 1}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Top Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[var(--border-default)] scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveTab('friends')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'friends'
              ? 'bg-[var(--bg-cream)] text-[var(--text-primary)] border border-[var(--border-default)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-transparent'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Friends</span>
          <span
            className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeTab === 'friends' ? 'bg-[var(--bg-cream)] text-[var(--text-primary)]' : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
            }`}
          >
            {friendsList.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('leaderboard')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'leaderboard'
              ? 'bg-[var(--bg-cream)] text-[var(--text-primary)] border border-[var(--border-default)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-transparent'
          }`}
        >
          <Trophy className="w-4 h-4" />
          <span>Weekly Leaderboard</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('requests')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'requests'
              ? 'bg-[var(--bg-cream)] text-[var(--text-primary)] border border-[var(--border-default)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-transparent'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          <span>Friend Requests</span>
          {incomingRequests.length > 0 && (
            <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-default)]">
              {incomingRequests.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: FRIENDS */}
      {activeTab === 'friends' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchFriendQuery}
                onChange={(e) => setSearchFriendQuery(e.target.value)}
                placeholder="Search friends by name, username, or institution..."
                className="w-full bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-default)] transition-colors"
              />
              {searchFriendQuery && (
                <button
                  type="button"
                  onClick={() => setSearchFriendQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] text-xs"
                >
                  Clear
                </button>
              )}
            </div>

            <Button
              variant="primary"
              icon={UserPlus}
              onClick={() => {
                setModalError('')
                setAddFriendSearchQuery('')
                setSearchResults([])
                setIsAddFriendModalOpen(true)
              }}
              className="shrink-0 shadow-lg shadow-sm"
            >
              Add Friend
            </Button>
          </div>

          {filteredFriends.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredFriends.map((friend) => (
                <Card
                  key={friend.friendshipId}
                  className="p-5 bg-[var(--bg-surface)] border-[var(--border-default)] flex flex-col justify-between hover:border-[var(--border-default)] transition-all"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <AvatarChip user={friend} />
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-[var(--text-primary)] text-sm tracking-tight">
                              {friend.displayName}
                            </h3>
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[var(--bg-secondary)] text-[var(--text-primary)]">
                              Lv.{friend.level}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)]">@{friend.username}</p>
                          {friend.institution && (
                            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{friend.institution}</p>
                          )}
                        </div>
                      </div>

                      <Badge variant="emerald" size="sm">
                        {friend.rankTitle}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-center mb-4">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Weekly XP</span>
                        <p className="text-sm font-extrabold text-[var(--text-primary)] mt-0.5">
                          +{friend.weeklyXp ?? 0}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Level</span>
                        <p className="text-sm font-extrabold text-[var(--text-primary)] mt-0.5">
                          Lv.{friend.level}
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-[var(--text-muted)]">Total XP</span>
                        <p className="text-sm font-extrabold text-[var(--text-primary)] mt-0.5">
                          {(friend.totalXp ?? 0).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[var(--border-default)] flex items-center justify-between">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => setViewingProfile(friend)}
                      className="border-[var(--border-default)] text-[var(--text-primary)] hover:text-[var(--text-primary)]"
                    >
                      View Profile
                    </Button>

                    <button
                      type="button"
                      onClick={() => setFriendToRemove(friend)}
                      className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium transition-colors cursor-pointer"
                    >
                      Remove Friend
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Users}
              title={searchFriendQuery ? 'No friends match your search' : 'No friends added yet'}
              description={
                searchFriendQuery
                  ? `No friends matched "${searchFriendQuery}".`
                  : 'Connect with classmates using their exact username to stay accountable.'
              }
              actionLabel={searchFriendQuery ? 'Clear Search' : 'Find Friends'}
              onAction={() => {
                if (searchFriendQuery) setSearchFriendQuery('')
                else setIsAddFriendModalOpen(true)
              }}
            />
          )}
        </div>
      )}

      {/* TAB 2: WEEKLY LEADERBOARD */}
      {activeTab === 'leaderboard' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)] tracking-tight">Weekly XP Leaderboard</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {weekBounds
                  ? `Week: ${weekBounds.weekStartDate} to ${weekBounds.weekEndDate} (${weekBounds.timeZone})`
                  : 'Ranked by weekly earned XP'}
              </p>
            </div>

            <div className="flex items-center p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setLeaderboardScope('friends')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  leaderboardScope === 'friends'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Friends Circle
              </button>
              <button
                type="button"
                onClick={() => setLeaderboardScope('global')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  leaderboardScope === 'global'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Global Opt-In
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] flex items-center gap-3 text-xs text-[var(--text-secondary)]">
            <Shield className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
            <span>
              <strong className="text-[var(--text-primary)]">Privacy-First Ranking:</strong> Only weekly & total XP and public display fields are shown. Private habits, tasks, and notes are never exposed.
            </span>
          </div>

          {leaderboardScope === 'global' && leaderboardData && !leaderboardData.currentUserParticipates && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-primary)]">
              Your account visibility is currently <strong>{leaderboardData.currentUserVisibility}</strong> or opted out of public leaderboards, so you are not listed on the Global Opt-In board.
            </div>
          )}

          {leaderboardLoading ? (
            <div className="py-12 flex items-center justify-center text-[var(--text-secondary)] gap-2 text-xs">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--text-primary)]" />
              <span>Refreshing weekly rankings...</span>
            </div>
          ) : leaderboardEntries.length > 0 ? (
            <Card className="p-0 overflow-hidden bg-[var(--bg-surface)] border-[var(--border-default)]">
              <div className="divide-y divide-[var(--border-subtle)]">
                {leaderboardEntries.map((entry) => (
                  <div
                    key={entry.userId}
                    className={`p-4 flex items-center justify-between gap-4 transition-colors ${
                      entry.isCurrentUser ? 'bg-[var(--bg-cream)]' : 'hover:bg-[var(--bg-secondary)]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                          entry.rank === 1
                            ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-default)]'
                            : entry.rank === 2
                            ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-default)]'
                            : entry.rank === 3
                            ? 'bg-orange-500/15 text-orange-400 border border-orange-500/30'
                            : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                        }`}
                      >
                        #{entry.rank}
                      </div>

                      <AvatarChip user={entry} size="sm" />

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[var(--text-primary)] text-sm truncate">
                            {entry.displayName}
                          </span>
                          {entry.isCurrentUser && (
                            <Badge variant="emerald" size="sm">You</Badge>
                          )}
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[var(--bg-secondary)] text-[var(--text-primary)]">
                            Lv.{entry.level}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] truncate">
                          @{entry.username}
                          {entry.institution ? ` • ${entry.institution}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-sm font-extrabold text-[var(--text-primary)]">
                        +{entry.weeklyXp.toLocaleString()} XP
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {entry.totalXp.toLocaleString()} total
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ) : (
            <EmptyState
              icon={Trophy}
              title="No leaderboard entries yet"
              description="Add friends or opt into the public leaderboard in Settings to compete weekly."
            />
          )}
        </div>
      )}

      {/* TAB 3: FRIEND REQUESTS */}
      {activeTab === 'requests' && (
        <div className="space-y-8">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[var(--text-primary)] tracking-tight flex items-center gap-2">
                <span>Incoming Requests</span>
                {incomingRequests.length > 0 && (
                  <Badge variant="rose" size="sm">{incomingRequests.length} Pending</Badge>
                )}
              </h2>
            </div>

            {incomingRequests.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {incomingRequests.map((reqItem) => (
                  <Card key={reqItem.friendshipId} className="p-4 bg-[var(--bg-surface)] border-[var(--border-default)] flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarChip user={reqItem} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-[var(--text-primary)] text-sm truncate">{reqItem.displayName}</h4>
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-[var(--bg-secondary)] text-[var(--text-primary)]">
                            Lv.{reqItem.level}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] truncate">@{reqItem.username}</p>
                        {reqItem.institution && (
                          <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">{reqItem.institution}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="primary"
                        size="xs"
                        icon={Check}
                        disabled={actionBusyId === reqItem.friendshipId}
                        onClick={() => handleAcceptRequest(reqItem)}
                      >
                        Accept
                      </Button>
                      <Button
                        variant="outline"
                        size="xs"
                        icon={X}
                        disabled={actionBusyId === reqItem.friendshipId}
                        onClick={() => handleDeclineRequest(reqItem.friendshipId)}
                        className="border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        Decline
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={UserCheck}
                title="No incoming requests"
                description="You have responded to all incoming friend requests."
              />
            )}
          </div>

          <div className="space-y-4 pt-4 border-t border-[var(--border-default)]">
            <h2 className="text-base font-bold text-[var(--text-primary)] tracking-tight">Sent / Outgoing Requests</h2>

            {outgoingRequests.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {outgoingRequests.map((reqItem) => (
                  <Card key={reqItem.friendshipId} className="p-4 bg-[var(--bg-surface)] border-[var(--border-default)] flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarChip user={reqItem} />
                      <div className="min-w-0">
                        <h4 className="font-bold text-[var(--text-primary)] text-sm truncate">{reqItem.displayName}</h4>
                        <p className="text-xs text-[var(--text-secondary)] truncate">@{reqItem.username}</p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                          Sent {new Date(reqItem.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <Badge variant="default" size="sm">Pending</Badge>
                      <button
                        type="button"
                        disabled={actionBusyId === reqItem.friendshipId}
                        onClick={() => handleCancelOutgoing(reqItem.friendshipId)}
                        className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">No pending outgoing friend requests.</p>
            )}
          </div>
        </div>
      )}

      {/* ADD FRIEND MODAL */}
      <Modal
        isOpen={isAddFriendModalOpen}
        onClose={() => setIsAddFriendModalOpen(false)}
        title="Add Friend by Username"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={addFriendSearchQuery}
              onChange={(e) => {
                const nextVal = e.target.value
                setAddFriendSearchQuery(nextVal)
                if (nextVal.trim().replace(/^@+/, '').length < 2) {
                  setSearchResults([])
                }
              }}
              placeholder="Enter username (at least 2 characters)..."
              className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl pl-9 pr-4 py-2.5 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-default)]"
            />
          </div>

          {modalError && (
            <p className="text-xs text-[var(--text-primary)]">{modalError}</p>
          )}

          <div className="max-h-72 overflow-y-auto space-y-2">
            {searchingUsers ? (
              <div className="py-8 flex items-center justify-center text-xs text-[var(--text-secondary)] gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--text-primary)]" />
                <span>Searching students...</span>
              </div>
            ) : addFriendSearchQuery.trim().replace(/^@+/, '').length < 2 ? (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">
                Type at least 2 characters of a student's username to search.
              </p>
            ) : searchResults.length > 0 ? (
              searchResults.map((student) => (
                <div
                  key={student.id}
                  className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarChip user={student} size="sm" />
                    <div className="min-w-0">
                      <h4 className="font-bold text-[var(--text-primary)] text-xs truncate">{student.displayName}</h4>
                      <p className="text-[11px] text-[var(--text-secondary)] truncate">
                        @{student.username} {student.institution ? `• ${student.institution}` : ''}
                      </p>
                    </div>
                  </div>

                  {student.relationshipStatus === 'accepted' ? (
                    <Badge variant="emerald" size="sm">Friends</Badge>
                  ) : student.relationshipStatus === 'outgoing_pending' ? (
                    <Badge variant="default" size="sm">Sent</Badge>
                  ) : student.relationshipStatus === 'incoming_pending' ? (
                    <Badge variant="amber" size="sm">Incoming</Badge>
                  ) : (
                    <Button
                      variant="primary"
                      size="xs"
                      disabled={actionBusyId === student.id}
                      onClick={() => handleSendRequest(student)}
                    >
                      Send Request
                    </Button>
                  )}
                </div>
              ))
            ) : (
              <p className="text-xs text-[var(--text-muted)] text-center py-6">
                No matching student accounts found.
              </p>
            )}
          </div>
        </div>
      </Modal>

      {/* VIEW FRIEND PROFILE MODAL */}
      <Modal
        isOpen={!!viewingProfile}
        onClose={() => setViewingProfile(null)}
        title={viewingProfile ? viewingProfile.displayName : 'Student Profile'}
      >
        {viewingProfile && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <AvatarChip user={viewingProfile} size="lg" />
              <div>
                <h3 className="text-lg font-extrabold text-[var(--text-primary)]">{viewingProfile.displayName}</h3>
                <p className="text-xs text-[var(--text-secondary)]">@{viewingProfile.username}</p>
                {viewingProfile.institution && (
                  <p className="text-xs text-[var(--text-primary)] mt-1">{viewingProfile.institution}</p>
                )}
              </div>
            </div>

            {viewingProfile.bio && (
              <p className="text-xs text-[var(--text-primary)] bg-[var(--bg-secondary)] p-3 rounded-xl border border-[var(--border-default)]">
                {viewingProfile.bio}
              </p>
            )}

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                <span className="text-[10px] uppercase text-[var(--text-muted)] font-bold">Level</span>
                <p className="text-lg font-black text-[var(--text-primary)] mt-0.5">{viewingProfile.level}</p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                <span className="text-[10px] uppercase text-[var(--text-muted)] font-bold">Weekly XP</span>
                <p className="text-lg font-black text-[var(--text-primary)] mt-0.5">
                  +{viewingProfile.weeklyXp ?? 0}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                <span className="text-[10px] uppercase text-[var(--text-muted)] font-bold">Total XP</span>
                <p className="text-lg font-black text-[var(--text-primary)] mt-0.5">
                  {(viewingProfile.totalXp ?? 0).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--border-default)] flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => setViewingProfile(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* REMOVE FRIEND CONFIRMATION MODAL */}
      <Modal
        isOpen={!!friendToRemove}
        onClose={() => setFriendToRemove(null)}
        title="Remove Friend"
      >
        {friendToRemove && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-primary)]">
              <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-primary)] mt-0.5" />
              <p>
                Remove <strong>{friendToRemove.displayName}</strong> (@{friendToRemove.username}) from your friends list? You can send a new friend request later.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setFriendToRemove(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={actionBusyId === friendToRemove.friendshipId}
                onClick={handleConfirmRemoveFriend}
              >
                Remove Friend
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

export default Friends
