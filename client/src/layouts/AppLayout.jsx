import React, { useState } from 'react'
import { NavLink, Outlet, useLocation, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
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
  Flame,
  Plus,
  Menu,
  X,
  ChevronRight,
  LogOut
} from 'lucide-react'
import { mockUser, mockProductivityScore } from '../data/mockData.js'

const primaryNavItems = [
  { name: 'Overview', path: '/overview', icon: LayoutDashboard },
  { name: 'Habits', path: '/habits', icon: CheckCircle2, badge: '5' },
  { name: 'Daily Planner', path: '/planner', icon: CalendarDays, badge: '3 due' },
  { name: 'Focus Mode', path: '/focus', icon: Timer, badge: '25m' }
]

const insightsNavItems = [
  { name: 'Analysis', path: '/analysis', icon: BarChart3 },
  { name: 'Yearly Activity', path: '/yearly', icon: Activity },
  { name: 'Friends & Rank', path: '/friends', icon: Users, badge: '#3' },
  { name: 'Achievements', path: '/achievements', icon: Trophy, badge: `Lv.${mockUser.level}` },
  { name: 'AI Coach', path: '/coach', icon: Sparkles, badge: 'Beta' }
]

const accountNavItems = [
  { name: 'Profile', path: '/profile', icon: User },
  { name: 'Settings', path: '/settings', icon: Settings }
]

export const AppLayout = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()

  const handleLogout = async () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    try {
      await logout()
    } catch {
      // Logout still clears local user state after response handling
    } finally {
      setIsLoggingOut(false)
      setIsMobileMenuOpen(false)
      navigate('/login', { replace: true })
    }
  }

  // Get current page label
  const allLinks = [...primaryNavItems, ...insightsNavItems, ...accountNavItems]
  const currentNav = allLinks.find((l) => location.pathname.startsWith(l.path)) || { name: 'Overview' }

  return (
    <div className="min-h-screen bg-[#090D16] text-slate-100 flex flex-col md:flex-row antialiased selection:bg-emerald-500 selection:text-slate-950">
      {/* =========================================================================
          DESKTOP PERSISTENT SIDEBAR
      ========================================================================= */}
      <aside className="hidden md:flex flex-col w-64 border-r border-slate-800/80 bg-[#0B0F19] p-4 shrink-0 justify-between select-none">
        <div>
          {/* Logo & Brand Header */}
          <Link to="/overview" className="flex items-center gap-2.5 px-3 py-3 mb-6 group">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-lg tracking-tight text-white leading-none">Student OS</span>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  V1
                </span>
              </div>
              <p className="text-[10px] text-slate-400 tracking-wider font-semibold uppercase mt-1">
                Productivity OS
              </p>
            </div>
          </Link>

          {/* User Quick Stats Pill */}
          <div className="mx-2 mb-6 p-2.5 rounded-xl bg-slate-900/90 border border-slate-800/80 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold text-xs">
                L{mockUser.level}
              </div>
              <div>
                <p className="text-xs font-bold text-white leading-none">{mockUser.totalXp} XP</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{mockUser.xpToNextLevel} XP to L{mockUser.level + 1}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-bold">
              <Flame className="w-3.5 h-3.5 fill-amber-400" />
              <span>14d</span>
            </div>
          </div>

          {/* Navigation Groups */}
          <nav className="space-y-6">
            {/* Primary Execution */}
            <div>
              <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
                Execution
              </p>
              <div className="space-y-1">
                {primaryNavItems.map((item) => {
                  const Icon = item.icon
                  const isActive = location.pathname === item.path
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={`flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                        <span>{item.name}</span>
                      </div>
                      {item.badge && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-medium">
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  )
                })}
              </div>
            </div>

            {/* Insights & Social */}
            <div>
              <p className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">
                Insights & Social
              </p>
              <div className="space-y-1">
                {insightsNavItems.map((item) => {
                  const Icon = item.icon
                  const isActive = location.pathname === item.path
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      className={`flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                        <span>{item.name}</span>
                      </div>
                      {item.badge && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-medium">
                          {item.badge}
                        </span>
                      )}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          </nav>
        </div>

        {/* Sidebar Footer / Account Links */}
        <div className="pt-4 border-t border-slate-800/80 space-y-2">
          {accountNavItems.map((item) => {
            const Icon = item.icon
            const isActive = location.pathname === item.path
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.name}</span>
              </NavLink>
            )
          })}

          <button
            type="button"
            disabled={isLoggingOut}
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-400/80 hover:text-rose-300 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
          >
            <LogOut className="w-4 h-4" />
            <span>{isLoggingOut ? 'Signing Out...' : 'Sign Out'}</span>
          </button>
        </div>
      </aside>

      {/* =========================================================================
          MAIN APPLICATION CONTAINER
      ========================================================================= */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* DESKTOP TOPBAR */}
        <header className="hidden md:flex items-center justify-between px-8 py-4 border-b border-slate-800/80 bg-[#090D16]/90 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-white tracking-tight">{currentNav.name}</h1>
            <span className="text-slate-600">/</span>
            <span className="text-xs text-slate-400 font-medium">Student OS Workspace</span>
          </div>

          <div className="flex items-center gap-4">
            {/* Quick Productivity Score Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs">
              <span className="text-slate-400 font-medium">Daily Score:</span>
              <span className="font-extrabold text-emerald-400">{mockProductivityScore.overall}%</span>
            </div>

            {/* Primary Action Button */}
            <Link
              to="/habits"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold shadow-md shadow-emerald-500/20 transition-all active:scale-[0.98]"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Quick Action</span>
            </Link>

            {/* Profile Avatar */}
            <Link to="/profile" className="flex items-center gap-2.5 pl-2 group">
              <img
                src={mockUser.avatarUrl}
                alt={mockUser.displayName}
                className="w-8 h-8 rounded-full object-cover border border-slate-700 group-hover:border-emerald-500 transition-colors"
              />
            </Link>
          </div>
        </header>

        {/* MOBILE TOPBAR */}
        <header className="flex md:hidden items-center justify-between px-4 py-3 border-b border-slate-800/80 bg-[#090D16]/95 backdrop-blur-lg sticky top-0 z-40">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-emerald-500 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-slate-950" />
            </div>
            <span className="font-extrabold text-base text-white tracking-tight">Student OS</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-xs font-bold text-emerald-400">
              {mockProductivityScore.overall}%
            </div>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white"
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {/* MOBILE SLIDE-OUT MENU DRAWER */}
        {isMobileMenuOpen && (
          <div className="md:hidden fixed inset-0 top-[53px] bg-slate-950/95 backdrop-blur-xl z-50 p-6 flex flex-col justify-between overflow-y-auto animate-in fade-in duration-150">
            <div className="space-y-6">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
                  All Modules
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[...primaryNavItems, ...insightsNavItems].map((item) => {
                    const Icon = item.icon
                    const isActive = location.pathname === item.path
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`p-3 rounded-xl border flex flex-col gap-2 transition-all ${
                          isActive
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <Icon className="w-5 h-5" />
                          {item.badge && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-bold">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-semibold">{item.name}</span>
                      </NavLink>
                    )
                  })}
                </div>
              </div>

              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
                  Account
                </p>
                <div className="space-y-2">
                  {accountNavItems.map((item) => {
                    const Icon = item.icon
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-200"
                      >
                        <div className="flex items-center gap-2.5">
                          <Icon className="w-4 h-4 text-slate-400" />
                          <span>{item.name}</span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-500" />
                      </NavLink>
                    )
                  })}
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-slate-800 flex justify-between items-center">
              <div className="flex items-center gap-2">
                <img src={mockUser.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover" />
                <div>
                  <p className="text-xs font-bold text-white leading-none">{user?.displayName || mockUser.displayName}</p>
                  <p className="text-[10px] text-slate-500">@{user?.username || mockUser.username}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={isLoggingOut}
                onClick={handleLogout}
                className="text-xs font-semibold text-rose-400 hover:underline disabled:opacity-50"
              >
                {isLoggingOut ? 'Signing Out...' : 'Sign Out'}
              </button>
            </div>
          </div>
        )}

        {/* DYNAMIC PAGE CONTENT */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24 md:pb-8">
          <Outlet />
        </main>

        {/* MOBILE BOTTOM NAVIGATION BAR */}
        <nav className="md:hidden fixed bottom-0 inset-x-0 bg-[#090D16]/95 backdrop-blur-lg border-t border-slate-800 flex justify-around items-center py-2 px-1 z-30">
          {primaryNavItems.map((item) => {
            const Icon = item.icon
            const isActive = location.pathname === item.path
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={`flex flex-col items-center justify-center py-1 px-3 text-[10px] font-semibold transition-colors ${
                  isActive ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <Icon className="w-5 h-5 mb-1" />
                <span>{item.name}</span>
              </NavLink>
            )
          })}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center py-1 px-3 text-[10px] font-semibold text-slate-500 hover:text-slate-300"
          >
            <Sparkles className="w-5 h-5 mb-1" />
            <span>More</span>
          </button>
        </nav>
      </div>
    </div>
  )
}

export default AppLayout
