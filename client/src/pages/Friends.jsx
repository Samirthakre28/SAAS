import React, { useState, useMemo } from 'react'
import {
  Users,
  Search,
  UserPlus,
  Flame,
  Check,
  X,
  Shield,
  Trophy,
  ArrowUp,
  ArrowDown,
  Minus,
  AlertCircle,
  UserCheck
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Modal } from '../components/ui/Modal.jsx'
import { EmptyState } from '../components/ui/EmptyState.jsx'
import {
  mockUser,
  mockLeaderboard,
  mockFriends as initialMockFriends,
  mockFriendRequests as initialMockFriendRequests,
  mockOutgoingRequests as initialMockOutgoingRequests,
  mockDiscoverUsers
} from '../data/mockData.js'

export const Friends = () => {
  const [activeTab, setActiveTab] = useState('friends') // 'friends' | 'leaderboard' | 'requests'
  const [leaderboardScope, setLeaderboardScope] = useState('friends') // 'friends' | 'global'

  // Friends & Requests Local State
  const [friendsList, setFriendsList] = useState(initialMockFriends)
  const [incomingRequests, setIncomingRequests] = useState(initialMockFriendRequests)
  const [outgoingRequests, setOutgoingRequests] = useState(initialMockOutgoingRequests)
  const [searchFriendQuery, setSearchFriendQuery] = useState('')

  // Add Friend Modal State
  const [isAddFriendModalOpen, setIsAddFriendModalOpen] = useState(false)
  const [addFriendSearchQuery, setAddFriendSearchQuery] = useState('')
  const [sentRequestUsernames, setSentRequestUsernames] = useState(new Set(['vikram_m']))

  // View Profile Modal State
  const [viewingProfile, setViewingProfile] = useState(null)

  // Remove Friend Confirmation Modal State
  const [friendToRemove, setFriendToRemove] = useState(null)

  // Filter Friends by Search Query
  const filteredFriends = useMemo(() => {
    if (!searchFriendQuery.trim()) return friendsList
    const q = searchFriendQuery.toLowerCase()
    return friendsList.filter(
      (f) =>
        f.displayName.toLowerCase().includes(q) ||
        f.username.toLowerCase().includes(q) ||
        (f.campus && f.campus.toLowerCase().includes(q))
    )
  }, [friendsList, searchFriendQuery])

  // Leaderboard Dataset (Friends vs Global)
  const activeLeaderboardData = useMemo(() => {
    if (leaderboardScope === 'friends') {
      // Include current user + friends
      const friendUsernames = new Set(friendsList.map((f) => f.username))
      return mockLeaderboard
        .filter((student) => student.isCurrentUser || friendUsernames.has(student.username))
        .sort((a, b) => b.weeklyScore - a.weeklyScore)
        .map((item, idx) => ({ ...item, rank: idx + 1 }))
    }
    // Global: full campus roster
    return mockLeaderboard
  }, [leaderboardScope, friendsList])

  // Accept Incoming Request Action
  const handleAcceptRequest = (req) => {
    // Remove from incoming requests
    setIncomingRequests((prev) => prev.filter((r) => r.id !== req.id))

    // Add to friends list
    const newFriend = {
      id: `frn_${req.username}_${friendsList.length + 1}`,
      username: req.username,
      displayName: req.displayName,
      avatarUrl: req.avatarUrl,
      level: 8,
      totalXp: 2750,
      weeklyScore: 85,
      streak: 7,
      status: 'Classmate',
      campus: req.campus || 'IIT Delhi',
      focusHours: 18.0,
      completedHabitsCount: 14,
      completedTasksCount: 8
    }
    setFriendsList((prev) => [newFriend, ...prev])
  }

  // Decline Incoming Request Action
  const handleDeclineRequest = (id) => {
    setIncomingRequests((prev) => prev.filter((r) => r.id !== id))
  }

  // Cancel Outgoing Request Action
  const handleCancelOutgoing = (id, username) => {
    setOutgoingRequests((prev) => prev.filter((r) => r.id !== id))
    setSentRequestUsernames((prev) => {
      const next = new Set(prev)
      next.delete(username)
      return next
    })
  }

  // Send New Friend Request Action
  const handleSendRequest = (user) => {
    if (sentRequestUsernames.has(user.username)) return

    const newOutgoing = {
      id: `req_out_${user.username}_${outgoingRequests.length + 1}`,
      username: user.username,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      campus: user.campus || 'IIT Delhi',
      level: user.level || 7,
      sentAt: 'Just now'
    }

    setOutgoingRequests((prev) => [newOutgoing, ...prev])
    setSentRequestUsernames((prev) => new Set([...prev, user.username]))
  }

  // Remove Friend Action
  const handleConfirmRemoveFriend = () => {
    if (!friendToRemove) return
    setFriendsList((prev) => prev.filter((f) => f.id !== friendToRemove.id))
    setFriendToRemove(null)
  }

  // Discover Users Search Filtering
  const discoveredUsersFiltered = useMemo(() => {
    if (!addFriendSearchQuery.trim()) return mockDiscoverUsers
    const q = addFriendSearchQuery.toLowerCase()
    return mockDiscoverUsers.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.campus.toLowerCase().includes(q)
    )
  }, [addFriendSearchQuery])

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {/* 1. Page Header with Current User XP and Level */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
              Social Accountability
            </span>
            <span className="text-xs text-slate-500">Peer Motivation</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Friends & Leaderboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Stay accountable, celebrate progress, and grow together.
          </p>
        </div>

        {/* Current User Level & XP Banner */}
        <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex items-center gap-3 self-start sm:self-auto shadow-sm">
          <img
            src={mockUser.avatarUrl}
            alt={mockUser.displayName}
            className="w-10 h-10 rounded-full object-cover border border-emerald-500/40"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-white">{mockUser.displayName}</span>
              <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                Level {mockUser.level}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
              <span className="text-amber-400 font-bold">{mockUser.totalXp.toLocaleString()} XP</span>
              <span>•</span>
              <span className="text-slate-400">{mockUser.xpToNextLevel} XP to Lv.9</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Top Navigation Tabs: Friends, Leaderboard, Friend Requests */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-800 scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveTab('friends')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
            activeTab === 'friends'
              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Friends</span>
          <span
            className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
              activeTab === 'friends' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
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
              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent'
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
              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          <span>Friend Requests</span>
          {incomingRequests.length > 0 && (
            <span className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
              {incomingRequests.length}
            </span>
          )}
        </button>
      </div>

      {/* =========================================================================
          TAB 1: FRIENDS SECTION
      ========================================================================= */}
      {activeTab === 'friends' && (
        <div className="space-y-6">
          {/* Friends Action Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchFriendQuery}
                onChange={(e) => setSearchFriendQuery(e.target.value)}
                placeholder="Search friends by name, username, or campus..."
                className="w-full bg-slate-900 border border-slate-800 rounded-xl pl-9 pr-8 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
              {searchFriendQuery && (
                <button
                  type="button"
                  onClick={() => setSearchFriendQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white text-xs"
                >
                  Clear
                </button>
              )}
            </div>

            <Button
              variant="primary"
              icon={UserPlus}
              onClick={() => setIsAddFriendModalOpen(true)}
              className="shrink-0 shadow-lg shadow-emerald-500/20"
            >
              Add Friend
            </Button>
          </div>

          {/* Friends Cards Grid */}
          {filteredFriends.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredFriends.map((friend) => (
                <Card
                  key={friend.id}
                  className="p-5 bg-slate-900/60 border-slate-800 flex flex-col justify-between hover:border-slate-700 transition-all"
                >
                  <div>
                    {/* Top Row: Avatar + Names + Level + Status */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={friend.avatarUrl}
                          alt={friend.displayName}
                          className="w-12 h-12 rounded-full object-cover border border-slate-700"
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-white text-sm tracking-tight">
                              {friend.displayName}
                            </h3>
                            <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">
                              Lv.{friend.level}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">@{friend.username}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">{friend.campus}</p>
                        </div>
                      </div>

                      <Badge variant="emerald" size="sm">
                        {friend.status}
                      </Badge>
                    </div>

                    {/* Metrics Strip */}
                    <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80 text-center mb-4">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-500">Weekly Score</span>
                        <p className="text-sm font-extrabold text-emerald-400 mt-0.5">
                          {friend.weeklyScore}%
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-500">Streak</span>
                        <p className="text-sm font-extrabold text-amber-400 mt-0.5 flex items-center justify-center gap-1">
                          <Flame className="w-3.5 h-3.5 fill-amber-400" />
                          <span>{friend.streak}d</span>
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-500">Total XP</span>
                        <p className="text-sm font-extrabold text-white mt-0.5">
                          {friend.totalXp.toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Actions: View Profile & Remove Friend */}
                  <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => setViewingProfile(friend)}
                      className="border-slate-700 text-slate-300 hover:text-white"
                    >
                      View Profile
                    </Button>

                    <button
                      type="button"
                      onClick={() => setFriendToRemove(friend)}
                      className="text-xs text-slate-500 hover:text-rose-400 transition-colors p-1 cursor-pointer"
                      title="Remove from friends"
                    >
                      Remove
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Users}
              title="No friends found"
              description={
                searchFriendQuery
                  ? `No friends matched "${searchFriendQuery}". Try clearing your search.`
                  : "You haven't added any study partners yet. Connect with classmates to motivate each other."
              }
              actionLabel={searchFriendQuery ? 'Clear Search' : 'Find Classmates'}
              onAction={
                searchFriendQuery
                  ? () => setSearchFriendQuery('')
                  : () => setIsAddFriendModalOpen(true)
              }
            />
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 2: LEADERBOARD SECTION
      ========================================================================= */}
      {activeTab === 'leaderboard' && (
        <div className="space-y-6">
          {/* Sub-Tab Scope Selector & Explanation Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setLeaderboardScope('friends')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  leaderboardScope === 'friends'
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                All Friends ({friendsList.length + 1})
              </button>
              <button
                type="button"
                onClick={() => setLeaderboardScope('global')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  leaderboardScope === 'global'
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Global Campus
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-400">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>Rankings reset weekly every Monday at 00:00 UTC</span>
            </div>
          </div>

          {/* Privacy & Normalized Scoring Notice */}
          <div className="p-3.5 rounded-xl bg-slate-900/40 border border-slate-800/80 flex items-start gap-2.5 text-xs text-slate-400">
            <InfoIcon className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-white">Fair Competition Policy:</strong> Standings reflect normalized weekly productivity (Habits + Tasks + Focus), not lifetime XP. Specific habit names, coursework tasks, and private notes are strictly confidential and never displayed.
            </p>
          </div>

          {/* Top 3 Podium Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {activeLeaderboardData.slice(0, 3).map((student) => {
              const isGold = student.rank === 1
              const isSilver = student.rank === 2

              return (
                <Card
                  key={student.username}
                  className={`text-center p-6 flex flex-col items-center justify-between relative overflow-hidden ${
                    isGold
                      ? 'border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-slate-900/60 to-slate-950'
                      : isSilver
                      ? 'border-slate-400/40 bg-gradient-to-b from-slate-400/10 via-slate-900/60 to-slate-950'
                      : 'border-amber-700/40 bg-gradient-to-b from-amber-700/10 via-slate-900/60 to-slate-950'
                  }`}
                >
                  <div className="flex flex-col items-center w-full">
                    {/* Rank Badge Header */}
                    <div className="mb-3 flex items-center justify-center">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-black shadow-lg ${
                          isGold
                            ? 'bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950'
                            : isSilver
                            ? 'bg-gradient-to-br from-slate-200 to-slate-400 text-slate-950'
                            : 'bg-gradient-to-br from-amber-600 to-amber-800 text-white'
                        }`}
                      >
                        #{student.rank}
                      </div>
                    </div>

                    <div className="relative mb-2">
                      <img
                        src={student.avatarUrl}
                        alt={student.displayName}
                        className="w-16 h-16 rounded-full object-cover border-2 border-slate-700 shadow-md"
                      />
                      {student.isCurrentUser && (
                        <span className="absolute -bottom-1 -right-1 text-[9px] font-black px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950">
                          YOU
                        </span>
                      )}
                    </div>

                    <h3 className="font-extrabold text-white text-base tracking-tight">
                      {student.displayName}
                    </h3>
                    <p className="text-xs text-slate-400">@{student.username}</p>
                    <span className="text-[10px] text-slate-500 mt-0.5">{student.campus}</span>
                  </div>

                  {/* Podium Stats */}
                  <div className="w-full mt-4 pt-4 border-t border-slate-800/80 grid grid-cols-3 text-center text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500">Score</span>
                      <p className="text-base font-extrabold text-emerald-400">{student.weeklyScore}%</p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500">Streak</span>
                      <p className="text-base font-extrabold text-amber-400 flex items-center justify-center gap-0.5">
                        <Flame className="w-3.5 h-3.5 fill-amber-400" />
                        <span>{student.streak}d</span>
                      </p>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-500">Weekly XP</span>
                      <p className="text-base font-extrabold text-white">{student.weeklyXp || 300}</p>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>

          {/* Full Leaderboard Standings Table */}
          <Card className="p-0 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-sm">Full Standings Table</h3>
                <p className="text-xs text-slate-400">Week 45 Active Study Term</p>
              </div>
              <span className="text-xs text-slate-500">
                Displaying {activeLeaderboardData.length} students
              </span>
            </div>

            <div className="divide-y divide-slate-800/80 overflow-x-auto">
              {activeLeaderboardData.map((student) => {
                const rankChange = student.rankChange || '0'
                const isPositive = rankChange.startsWith('+')
                const isNegative = rankChange.startsWith('-')

                return (
                  <div
                    key={student.username}
                    className={`px-6 py-3.5 flex items-center justify-between text-xs transition-colors min-w-[580px] ${
                      student.isCurrentUser
                        ? 'bg-emerald-500/10 hover:bg-emerald-500/15'
                        : 'hover:bg-slate-800/30'
                    }`}
                  >
                    {/* Rank & Movement & Profile */}
                    <div className="flex items-center gap-4">
                      {/* Rank Number + Movement Arrow */}
                      <div className="w-9 flex flex-col items-center shrink-0">
                        <span className="font-extrabold text-white text-sm">#{student.rank}</span>
                        <div className="flex items-center text-[10px]">
                          {isPositive ? (
                            <span className="text-emerald-400 flex items-center">
                              <ArrowUp className="w-2.5 h-2.5" />
                              {rankChange}
                            </span>
                          ) : isNegative ? (
                            <span className="text-rose-400 flex items-center">
                              <ArrowDown className="w-2.5 h-2.5" />
                              {rankChange}
                            </span>
                          ) : (
                            <span className="text-slate-500 flex items-center">
                              <Minus className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>
                      </div>

                      <img
                        src={student.avatarUrl}
                        alt=""
                        className="w-10 h-10 rounded-full object-cover border border-slate-700 shrink-0"
                      />

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-sm">
                            {student.displayName}
                          </span>
                          {student.isCurrentUser && (
                            <Badge variant="emerald" size="sm">You</Badge>
                          )}
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 font-bold">
                            Lv.{student.level}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500">@{student.username} • {student.campus}</span>
                      </div>
                    </div>

                    {/* Columns: Weekly XP, Streak, Completed Ratios, Score */}
                    <div className="flex items-center gap-6 sm:gap-10">
                      <div className="text-right">
                        <span className="text-white font-bold text-xs">{student.weeklyXp || 300} XP</span>
                        <p className="text-[10px] text-slate-500">Weekly XP</p>
                      </div>

                      <div className="text-right">
                        <div className="flex items-center gap-1 text-amber-400 font-bold justify-end text-xs">
                          <Flame className="w-3.5 h-3.5 fill-amber-400" />
                          <span>{student.streak}d</span>
                        </div>
                        <p className="text-[10px] text-slate-500">Streak</p>
                      </div>

                      <div className="text-right">
                        <span className="text-slate-300 font-semibold text-xs">
                          {student.completedHabitsCount || 12}H / {student.completedTasksCount || 7}T
                        </span>
                        <p className="text-[10px] text-slate-500">Habits/Tasks</p>
                      </div>

                      <div className="text-right min-w-[3.5rem]">
                        <span className="text-base font-extrabold text-emerald-400">
                          {student.weeklyScore}%
                        </span>
                        <p className="text-[10px] text-slate-500">Score</p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      )}

      {/* =========================================================================
          TAB 3: FRIEND REQUESTS (Incoming & Outgoing Separated)
      ========================================================================= */}
      {activeTab === 'requests' && (
        <div className="max-w-2xl mx-auto space-y-8">
          {/* Incoming Requests Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-base tracking-tight">Incoming Requests</h3>
                <p className="text-xs text-slate-400">Classmates requesting to connect</p>
              </div>
              <Badge variant={incomingRequests.length > 0 ? 'emerald' : 'default'} size="sm">
                {incomingRequests.length} Pending
              </Badge>
            </div>

            {incomingRequests.length > 0 ? (
              <div className="space-y-2.5">
                {incomingRequests.map((req) => (
                  <Card key={req.id} className="p-4 flex items-center justify-between bg-slate-900/60 border-slate-800">
                    <div className="flex items-center gap-3.5">
                      <img src={req.avatarUrl} alt="" className="w-11 h-11 rounded-full object-cover border border-slate-700" />
                      <div>
                        <h4 className="font-bold text-white text-sm">{req.displayName}</h4>
                        <p className="text-xs text-slate-400">@{req.username} • {req.campus}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{req.mutualFriends} mutual classmates</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        variant="primary"
                        size="xs"
                        icon={Check}
                        onClick={() => handleAcceptRequest(req)}
                      >
                        Accept
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        icon={X}
                        onClick={() => handleDeclineRequest(req.id)}
                      >
                        Decline
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="p-8 text-center border-dashed bg-slate-900/30">
                <UserCheck className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-xs font-semibold text-white">No incoming requests</p>
                <p className="text-[11px] text-slate-500 mt-0.5">You're all caught up on classmate invites.</p>
              </Card>
            )}
          </div>

          {/* Outgoing Requests Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-base tracking-tight">Outgoing Requests</h3>
                <p className="text-xs text-slate-400">Requests you have sent to peers</p>
              </div>
              <span className="text-xs text-slate-500">{outgoingRequests.length} Sent</span>
            </div>

            {outgoingRequests.length > 0 ? (
              <div className="space-y-2.5">
                {outgoingRequests.map((outReq) => (
                  <Card key={outReq.id} className="p-4 flex items-center justify-between bg-slate-900/40 border-slate-800">
                    <div className="flex items-center gap-3.5">
                      <img src={outReq.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover border border-slate-700" />
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-white text-sm">{outReq.displayName}</h4>
                          <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-1.5 py-0.2 rounded border border-amber-500/20">
                            Pending
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">@{outReq.username} • {outReq.campus}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">Sent {outReq.sentAt}</p>
                      </div>
                    </div>

                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleCancelOutgoing(outReq.id, outReq.username)}
                      className="text-slate-400 hover:text-rose-400"
                    >
                      Cancel
                    </Button>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="p-6 text-center border-dashed bg-slate-900/30">
                <p className="text-xs text-slate-500">No active outgoing requests.</p>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: ADD FRIEND SEARCH & DISCOVER
      ========================================================================= */}
      <Modal
        isOpen={isAddFriendModalOpen}
        onClose={() => setIsAddFriendModalOpen(false)}
        title="Find & Add Classmates"
        subtitle="Search classmates by @username or browse recommended study partners."
      >
        <div className="space-y-5">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by username (e.g. tanya_verma)..."
              value={addFriendSearchQuery}
              onChange={(e) => setAddFriendSearchQuery(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-white placeholder-slate-600 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Recommended Classmates List */}
          <div className="space-y-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Suggested Classmates
            </span>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {discoveredUsersFiltered.map((user) => {
                const isAlreadyFriend = friendsList.some((f) => f.username === user.username)
                const isRequestSent = sentRequestUsernames.has(user.username)

                return (
                  <div
                    key={user.id}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <img src={user.avatarUrl} alt="" className="w-10 h-10 rounded-full object-cover border border-slate-700" />
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-white text-xs">{user.displayName}</h4>
                          <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-slate-800 text-slate-400">
                            Lv.{user.level}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">@{user.username} • {user.campus}</p>
                        <p className="text-[10px] text-emerald-400 font-semibold mt-0.5">
                          {user.weeklyScore ? `${user.weeklyScore}% weekly score` : `${user.mutualFriends} mutual friends`}
                        </p>
                      </div>
                    </div>

                    {isAlreadyFriend ? (
                      <span className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg">
                        Friends
                      </span>
                    ) : isRequestSent ? (
                      <span className="text-xs font-semibold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                        Request Sent
                      </span>
                    ) : (
                      <Button
                        variant="primary"
                        size="xs"
                        icon={UserPlus}
                        onClick={() => handleSendRequest(user)}
                      >
                        Add
                      </Button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => setIsAddFriendModalOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* =========================================================================
          MODAL: VIEW PUBLIC PROFILE (Strict Privacy Safeguards)
      ========================================================================= */}
      <Modal
        isOpen={!!viewingProfile}
        onClose={() => setViewingProfile(null)}
        title="Student Public Profile"
      >
        {viewingProfile && (
          <div className="space-y-5">
            {/* Profile Hero */}
            <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-950 border border-slate-800">
              <img
                src={viewingProfile.avatarUrl}
                alt={viewingProfile.displayName}
                className="w-14 h-14 rounded-full object-cover border-2 border-emerald-500/40"
              />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-white text-base tracking-tight">
                    {viewingProfile.displayName}
                  </h3>
                  <Badge variant="emerald" size="sm">Level {viewingProfile.level}</Badge>
                </div>
                <p className="text-xs text-slate-400">@{viewingProfile.username}</p>
                <p className="text-[11px] text-slate-500 mt-1">{viewingProfile.campus}</p>
              </div>
            </div>

            {/* Public Aggregate Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500">Weekly Score</span>
                <p className="text-lg font-black text-emerald-400 mt-0.5">{viewingProfile.weeklyScore}%</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500">Streak</span>
                <p className="text-lg font-black text-amber-400 mt-0.5">{viewingProfile.streak}d</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500">Total XP</span>
                <p className="text-lg font-black text-white mt-0.5">{viewingProfile.totalXp.toLocaleString()}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500">Focus Hours</span>
                <p className="text-lg font-black text-blue-400 mt-0.5">{viewingProfile.focusHours}h</p>
              </div>
            </div>

            {/* Privacy Safeguard Note */}
            <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20 flex items-start gap-2.5 text-xs text-slate-400">
              <Shield className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p>
                <strong className="text-white">Strict Student Privacy:</strong> Specific habit titles, coursework assignments, and study notes are never shared with classmates. Only high-level consistency rates and total focus minutes are visible.
              </p>
            </div>

            <div className="pt-3 border-t border-slate-800 flex justify-end">
              <Button variant="ghost" size="sm" onClick={() => setViewingProfile(null)}>
                Close Profile
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* =========================================================================
          MODAL: REMOVE FRIEND CONFIRMATION
      ========================================================================= */}
      <Modal
        isOpen={!!friendToRemove}
        onClose={() => setFriendToRemove(null)}
        title="Remove Friend"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-950/30 border border-rose-900/50 text-rose-300 text-xs leading-relaxed">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
            <p>
              Are you sure you want to remove <strong className="text-white font-bold">{friendToRemove?.displayName}</strong> (@{friendToRemove?.username}) from your friends circle?
              You will no longer see each other on your Friends-only leaderboard.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button variant="ghost" size="sm" onClick={() => setFriendToRemove(null)}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmRemoveFriend}>
              Remove Friend
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}

// Inline helper info icon
const InfoIcon = ({ className }) => <Shield className={className} />

export default Friends
