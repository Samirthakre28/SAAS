import React, { useState, useEffect } from 'react'
import { NavLink, Outlet, useLocation, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import { useTheme } from '../hooks/useTheme.js'
import { xpApi } from '../services/api.js'
import {
  LayoutDashboard,
  CheckCircle2,
  CalendarDays,
  Timer,
  BarChart3,
  Activity,
  Users,
  Trophy,
  Sparkles,
  User,
  Settings,
  Menu,
  X,
  LogOut,
  Sun,
  Moon,
  Monitor
} from 'lucide-react'

const primaryNavItems = [
  { name: 'Overview', path: '/overview', icon: LayoutDashboard },
  { name: 'Habits', path: '/habits', icon: CheckCircle2 },
  { name: 'Daily Planner', path: '/planner', icon: CalendarDays },
  { name: 'Focus Mode', path: '/focus', icon: Timer }
]

const insightsNavItems = [
  { name: 'Analysis', path: '/analysis', icon: BarChart3 },
  { name: 'Yearly Activity', path: '/yearly', icon: Activity },
  { name: 'Friends & Rank', path: '/friends', icon: Users },
  { name: 'Achievements', path: '/achievements', icon: Trophy },
  { name: 'AI Coach', path: '/coach', icon: Sparkles }
]

const accountNavItems = [
  { name: 'Profile', path: '/profile', icon: User },
  { name: 'Settings', path: '/settings', icon: Settings }
]

const ThemeSegmentedControl = () => {
  const { themeMode, setThemeMode } = useTheme()
  const options = [
    { id: 'light', icon: Sun, label: 'Light' },
    { id: 'dark', icon: Moon, label: 'Dark' },
    { id: 'system', icon: Monitor, label: 'Auto' }
  ]

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
    >
      {options.map((opt) => {
        const Icon = opt.icon
        const active = themeMode === opt.id
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setThemeMode(opt.id)}
            className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium transition-all cursor-pointer ${
              active
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="w-3 h-3" />
            <span>{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export const AppLayout = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [xpSummary, setXpSummary] = useState({ level: 1, totalXp: 0, xpToNextLevel: 200, weeklyXp: 0 })
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  useEffect(() => {
    if (!user) return
    let cancelled = false
    xpApi
      .getSummary({ limit: 1 })
      .then((res) => {
        if (!cancelled && res.data?.data) {
          setXpSummary(res.data.data)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [user, location.pathname])

  const handleLogout = async () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    try {
      await logout()
    } catch {
      // Clear local auth state after response
    } finally {
      setIsLoggingOut(false)
      setIsMobileMenuOpen(false)
      navigate('/login', { replace: true })
    }
  }

  const displayName = user?.displayName || user?.username || 'Student'
  const initial = displayName.charAt(0).toUpperCase()

  const renderNavSection = (label, items, onItemClick) => (
    <div>
      <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
        {label}
      </p>
      <div className="space-y-0.5">
        {items.map((item) => {
          const Icon = item.icon
          const isActive = location.pathname === item.path
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onItemClick}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] transition-colors ${
                isActive
                  ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]/55 font-medium'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[var(--accent-emerald)]' : 'text-[var(--text-muted)]'
                }`}
              />
              <span className="truncate">{item.name}</span>
            </NavLink>
          )
        })}
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[var(--bg-surface)] border-r border-[var(--border-default)] justify-between z-30">
        <div className="p-4 flex-1 overflow-y-auto space-y-5">
          {/* Brand */}
          <Link to="/overview" className="flex items-center gap-2.5 px-2 py-1 group">
            <div className="h-8 w-8 rounded-xl bg-[#10B981] flex items-center justify-center shadow-sm">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-[var(--text-primary)] block leading-none">
                Student OS
              </span>
              <span className="text-[11px] text-[var(--text-muted)] block mt-0.5">
                Workspace
              </span>
            </div>
          </Link>

          {/* Compact Level & XP Pill */}
          <Link
            to="/achievements"
            className="block p-3 rounded-xl bg-[var(--bg-secondary)]/70 border border-[var(--border-subtle)] hover:border-[var(--border-active)] transition-colors"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] flex items-center justify-center font-bold text-xs tabular-nums">
                  L{xpSummary.level}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)] tabular-nums leading-none">
                    {xpSummary.totalXp.toLocaleString()} XP
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-1 tabular-nums">
                    {xpSummary.xpToNextLevel} to L{xpSummary.level + 1}
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-semibold text-[var(--accent-emerald)] tabular-nums">
                +{xpSummary.weeklyXp ?? 0}w
              </span>
            </div>
          </Link>

          {/* Navigation Groups */}
          <nav className="space-y-5">
            {renderNavSection('Execution', primaryNavItems)}
            {renderNavSection('Insights & Social', insightsNavItems)}
            {renderNavSection('Account', accountNavItems)}
          </nav>
        </div>

        {/* Sidebar Footer: Theme Selector & User Menu */}
        <div className="p-4 border-t border-[var(--border-default)] space-y-3">
          <ThemeSegmentedControl />

          <div className="flex items-center justify-between gap-2 pt-1">
            <Link
              to="/profile"
              className="flex items-center gap-2.5 min-w-0 group flex-1"
            >
              <div className="w-8 h-8 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-center text-xs font-semibold text-[var(--text-primary)] shrink-0">
                {initial}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text-primary)] truncate group-hover:text-[var(--accent-emerald)] transition-colors">
                  {displayName}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  @{user?.username || 'student'}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              aria-label="Sign out"
              title="Sign out"
              className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--accent-rose)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[var(--bg-surface)]/90 backdrop-blur-md border-b border-[var(--border-default)] px-4 h-14 flex items-center justify-between">
        <Link to="/overview" className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-lg bg-[#10B981] flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <span className="font-bold text-base tracking-tight text-[var(--text-primary)]">
            Student OS
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to="/achievements"
            className="px-2.5 py-1 rounded-lg bg-[var(--bg-secondary)] text-xs font-semibold text-[var(--text-primary)] tabular-nums"
          >
            L{xpSummary.level} • {xpSummary.totalXp} XP
          </Link>
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-over Navigation */}
      {isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[var(--bg-surface)] border-r border-[var(--border-default)] h-full flex flex-col justify-between p-4 z-10 overflow-y-auto">
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
                <span className="font-bold text-base text-[var(--text-primary)]">Student OS</span>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="space-y-5">
                {renderNavSection('Execution', primaryNavItems, () => setIsMobileMenuOpen(false))}
                {renderNavSection('Insights & Social', insightsNavItems, () => setIsMobileMenuOpen(false))}
                {renderNavSection('Account', accountNavItems, () => setIsMobileMenuOpen(false))}
              </nav>
            </div>

            <div className="pt-4 border-t border-[var(--border-default)] space-y-3 mt-6">
              <ThemeSegmentedControl />
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] text-xs font-semibold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{isLoggingOut ? 'Signing out...' : 'Sign Out'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

export default AppLayout
