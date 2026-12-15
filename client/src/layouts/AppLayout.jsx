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
      className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)]"
    >
      {options.map((opt) => {
        const Icon = opt.icon
        const active = themeMode === opt.id
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setThemeMode(opt.id)}
            className={`flex items-center justify-center gap-1 py-1.5 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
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
  const { user, isAuthenticated, logout } = useAuth()

  useEffect(() => {
    if (!isAuthenticated || !user) return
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
  }, [isAuthenticated, user, location.pathname])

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
      navigate('/overview', { replace: true })
    }
  }

  const displayName = user?.displayName || user?.username || 'Student'
  const initial = displayName.charAt(0).toUpperCase()

  const renderNavSection = (label, items, onItemClick) => (
    <div>
      <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
        {label}
      </p>
      <div className="space-y-1">
        {items.map((item) => {
          const Icon = item.icon
          const isActive = location.pathname === item.path
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onItemClick}
              className={`flex items-center gap-2.5 px-3.5 py-2 rounded-full text-[13px] transition-colors ${
                isActive
                  ? 'bg-[var(--bg-cream)] text-[var(--text-primary)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] font-medium'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)]'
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
      {/* Floating Modular Beige Sidebar */}
      <aside
        style={{ boxShadow: 'var(--shadow-card)' }}
        className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-4 lg:left-4 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-3xl justify-between z-30 overflow-hidden"
      >
        <div className="p-4 flex-1 overflow-y-auto space-y-5">
          {/* Brand */}
          <Link to="/overview" className="flex items-center gap-2.5 px-2 py-1">
            <div className="h-8 w-8 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-[var(--text-primary)] block leading-none">
                EUPRESIA
              </span>
              <span className="text-[11px] text-[var(--text-secondary)] block mt-0.5">
                Workspace
              </span>
            </div>
          </Link>

          {/* Compact Level & XP Pill (Authenticated) OR Guest Mode Card */}
          {isAuthenticated ? (
            <Link
              to="/achievements"
              className="block p-3.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-default)] hover:border-[var(--border-active)] transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-primary)] flex items-center justify-center font-bold text-xs tabular-nums">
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
                <span className="text-[11px] font-semibold text-[var(--accent-primary)] tabular-nums">
                  +{xpSummary.weeklyXp ?? 0}w
                </span>
              </div>
            </Link>
          ) : (
            <div className="p-3.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-default)] space-y-2.5">
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">Guest Mode</p>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                  Explore freely. Sign up to save habits, tasks &amp; XP.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <Link
                  to="/login"
                  state={{ from: location }}
                  className="text-center py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-cream)] transition-colors"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  state={{ from: location }}
                  className="text-center py-1.5 rounded-full bg-[var(--accent-primary)] text-[var(--accent-primary-text)] text-[11px] font-semibold hover:bg-[var(--accent-primary-hover)] transition-colors"
                >
                  Sign up
                </Link>
              </div>
            </div>
          )}

          {/* Navigation Groups */}
          <nav className="space-y-5">
            {renderNavSection('Execution', primaryNavItems)}
            {renderNavSection('Insights & Social', insightsNavItems)}
            {renderNavSection('Account', accountNavItems)}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 space-y-3">
          <ThemeSegmentedControl />

          {isAuthenticated ? (
            <div className="flex items-center justify-between gap-2 pt-1">
              <Link to="/profile" className="flex items-center gap-2.5 min-w-0 group flex-1">
                <div className="w-8 h-8 rounded-full bg-[var(--bg-cream)] border border-[var(--border-default)] flex items-center justify-center text-xs font-semibold text-[var(--text-primary)] shrink-0">
                  {initial}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate group-hover:underline">
                    {displayName}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">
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
                className="p-2 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text-primary)] truncate">Guest Explorer</p>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">Previewing workspace</p>
              </div>
              <Link
                to="/login"
                state={{ from: location }}
                className="px-3 py-1.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-cream)] shrink-0"
              >
                Log in
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-md border-b border-[var(--border-default)] px-4 h-14 flex items-center justify-between">
        <Link to="/overview" className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" />
          </div>
          <span className="font-bold text-base tracking-tight text-[var(--text-primary)]">
            EUPRESIA
          </span>
        </Link>

        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <Link
              to="/achievements"
              className="px-3 py-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] tabular-nums"
            >
              L{xpSummary.level} • {xpSummary.totalXp} XP
            </Link>
          ) : (
            <Link
              to="/login"
              state={{ from: location }}
              className="px-3 py-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)]"
            >
              Log in
            </Link>
          )}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 rounded-full text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-over Navigation */}
      {isMobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#514638]/35 backdrop-blur-xs"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[var(--bg-surface)] border-r border-[var(--border-default)] h-full flex flex-col justify-between p-4 z-10 overflow-y-auto">
            <div className="space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
                <span className="font-bold text-base text-[var(--text-primary)]">EUPRESIA</span>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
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

            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3 mt-6">
              <ThemeSegmentedControl />
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{isLoggingOut ? 'Signing out...' : 'Sign Out'}</span>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    state={{ from: location }}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-center py-2 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)]"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    state={{ from: location }}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-center py-2 rounded-full bg-[var(--accent-primary)] text-xs font-semibold text-[var(--accent-primary-text)]"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area: Spacious Modular Beige UI Canvas */}
      <main className="flex-1 lg:pl-72 min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

export default AppLayout
