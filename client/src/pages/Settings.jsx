import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import {
  Globe,
  Calendar,
  Clock,
  Palette,
  Bell,
  Shield,
  Timer,
  CreditCard,
  Download,
  LogOut,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Check,
  Sliders
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { mockUser } from '../data/mockData.js'

// Initial default settings state
const DEFAULT_SETTINGS = {
  // Account & Regional
  timezone: 'Asia/Kolkata',
  dateFormat: 'YYYY-MM-DD',
  weekStartsOn: 'Monday',
  language: 'en-US',

  // Appearance
  theme: 'dark',
  accentColor: 'emerald',

  // Notifications
  dailyHabitReminder: true,
  dailyReminderTime: '20:30',
  taskDueReminders: true,
  focusSessionAlerts: true,
  weeklyProductivitySummary: true,
  achievementAlerts: true,

  // Privacy & Social
  profileVisibility: 'friends',
  showOnLeaderboard: true,

  // Focus Defaults
  focusDurationMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  soundAlerts: true
}

export const Settings = () => {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const [activeTab, setActiveTab] = useState('account')
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [saveFeedback, setSaveFeedback] = useState('')
  const [exporting, setExporting] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const handleSignOut = async () => {
    if (isLoggingOut) return
    setIsLoggingOut(true)
    try {
      await logout()
    } catch {
      // Local state cleared after handling response
    } finally {
      setIsLoggingOut(false)
      navigate('/login', { replace: true })
    }
  }

  // Trigger feedback banner
  const triggerSuccess = (message) => {
    setSaveFeedback(message)
    setTimeout(() => {
      setSaveFeedback('')
    }, 3500)
  }

  // Save handlers per section
  const handleSaveAccountPreferences = (e) => {
    e.preventDefault()
    triggerSuccess('Account & regional preferences updated locally (Mock State).')
  }

  const handleSaveFocusPreferences = (e) => {
    e.preventDefault()
    // Validate focus ranges
    const focus = Math.max(10, Math.min(120, Number(settings.focusDurationMinutes) || 25))
    const sBreak = Math.max(2, Math.min(30, Number(settings.shortBreakMinutes) || 5))
    const lBreak = Math.max(5, Math.min(60, Number(settings.longBreakMinutes) || 15))
    const interval = Math.max(2, Math.min(10, Number(settings.longBreakInterval) || 4))

    setSettings((prev) => ({
      ...prev,
      focusDurationMinutes: focus,
      shortBreakMinutes: sBreak,
      longBreakMinutes: lBreak,
      longBreakInterval: interval
    }))

    triggerSuccess('Focus timer defaults saved locally (Mock State).')
  }

  const handleToggleNotification = (key) => {
    setSettings((prev) => ({
      ...prev,
      [key]: !prev[key]
    }))
    triggerSuccess(`Notification preference updated.`)
  }

  const handleResetDefaults = () => {
    setSettings(DEFAULT_SETTINGS)
    triggerSuccess('All settings restored to default values (Mock State).')
  }

  const handleExportData = () => {
    setExporting(true)
    setTimeout(() => {
      setExporting(false)
      const exportPayload = {
        exportedAt: new Date().toISOString(),
        user: {
          id: mockUser.id,
          username: mockUser.username,
          displayName: mockUser.displayName,
          email: mockUser.email,
          institution: mockUser.institution,
          degree: mockUser.degree
        },
        localPreferences: settings,
        note: 'Student OS Local Data Export'
      }

      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportPayload, null, 2))
      const downloadAnchor = document.createElement('a')
      downloadAnchor.setAttribute('href', dataStr)
      downloadAnchor.setAttribute('download', `student_os_settings_${mockUser.username}.json`)
      document.body.appendChild(downloadAnchor)
      downloadAnchor.click()
      downloadAnchor.remove()
      triggerSuccess('Sample data archive exported successfully.')
    }, 600)
  }

  const navTabs = [
    { id: 'account', label: 'Account & Regional', icon: Globe },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'privacy', label: 'Privacy & Social', icon: Shield },
    { id: 'focus', label: 'Focus Defaults', icon: Timer },
    { id: 'session', label: 'Pass & Session', icon: CreditCard }
  ]

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 animate-in fade-in duration-150">
      {/* =========================================================================
          1. SETTINGS PAGE HEADER
      ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <Badge variant="emerald" size="sm">
              <Sliders className="w-3 h-3 text-emerald-400" />
              Settings
            </Badge>
            <Badge variant="default" size="sm">
              Local Demo State
            </Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Settings & Preferences
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Configure your academic rhythm, notification thresholds, focus defaults, and privacy controls.
          </p>
        </div>

        {/* Global Reset Action */}
        <Button
          variant="outline"
          size="sm"
          icon={RotateCcw}
          onClick={handleResetDefaults}
          className="self-start sm:self-auto shrink-0"
        >
          Reset Defaults
        </Button>
      </div>

      {/* Local Feedback Banner */}
      {saveFeedback && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between shadow-sm animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-semibold">{saveFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveFeedback('')}
            className="text-emerald-400 hover:text-white ml-2 text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {/* Settings Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-800 scrollbar-none">
        {navTabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* =========================================================================
          2. ACCOUNT & REGIONAL PREFERENCES
      ========================================================================= */}
      {activeTab === 'account' && (
        <Card className="p-6 space-y-6 bg-slate-900 border-slate-800">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-emerald-400" />
              Account & Regional Preferences
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Configure date formats and timezone anchors. Streaks calculate according to your selected timezone cut-off.
            </p>
          </div>

          <form onSubmit={handleSaveAccountPreferences} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Timezone */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  Timezone Anchor
                </label>
                <select
                  value={settings.timezone}
                  onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="Asia/Kolkata">Asia/Kolkata (IST, UTC+05:30) [Default]</option>
                  <option value="America/New_York">America/New_York (EST, UTC-05:00)</option>
                  <option value="America/Los_Angeles">America/Los_Angeles (PST, UTC-08:00)</option>
                  <option value="Europe/London">Europe/London (GMT/BST, UTC+00:00)</option>
                  <option value="Asia/Dubai">Asia/Dubai (GST, UTC+04:00)</option>
                  <option value="Asia/Singapore">Asia/Singapore (SGT, UTC+08:00)</option>
                </select>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Local display anchor only. Does not alter backend server clock.
                </span>
              </div>

              {/* Date Format */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                  Date Format
                </label>
                <select
                  value={settings.dateFormat}
                  onChange={(e) => setSettings({ ...settings, dateFormat: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="YYYY-MM-DD">YYYY-MM-DD (ISO 8601 • 2026-11-06)</option>
                  <option value="DD/MM/YYYY">DD/MM/YYYY (UK / India • 06/11/2026)</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY (US Standard • 11/06/2026)</option>
                </select>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Controls how calendar dates render across planner and habits.
                </span>
              </div>

              {/* First Day of Week */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  First Day of Week
                </label>
                <select
                  value={settings.weekStartsOn}
                  onChange={(e) => setSettings({ ...settings, weekStartsOn: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="Monday">Monday (Academic Standard)</option>
                  <option value="Sunday">Sunday</option>
                  <option value="Saturday">Saturday</option>
                </select>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Determines weekly rhythm columns in Daily Planner and Analysis.
                </span>
              </div>

              {/* Language */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  Interface Language
                </label>
                <select
                  value={settings.language}
                  onChange={(e) => setSettings({ ...settings, language: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="en-US">English (Academic Standard)</option>
                </select>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Additional student localized languages planned for future versions.
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                Changes apply immediately in local state
              </span>
              <Button type="submit" variant="primary" size="sm">
                Save Preferences
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* =========================================================================
          3. APPEARANCE PREFERENCES
      ========================================================================= */}
      {activeTab === 'appearance' && (
        <Card className="p-6 space-y-6 bg-slate-900 border-slate-800">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Palette className="w-4 h-4 text-emerald-400" />
              Appearance & Theme
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Student OS is engineered with a high-contrast dark palette to reduce eye fatigue during late study sessions.
            </p>
          </div>

          <div className="space-y-4">
            {/* Active Theme Card */}
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Active Theme
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-xl border-2 border-emerald-500/80 bg-slate-950 text-white relative">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-white">Midnight Dark (Default)</span>
                    <Badge variant="emerald" size="sm">Active</Badge>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Deep charcoal (#090D16) background with emerald accents. Optimized for low-light study blocks.
                  </p>
                  <div className="mt-3 flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-slate-950 border border-slate-700" />
                    <span className="w-4 h-4 rounded-full bg-slate-900 border border-slate-700" />
                    <span className="w-4 h-4 rounded-full bg-emerald-500" />
                    <span className="w-4 h-4 rounded-full bg-purple-500" />
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/40 text-slate-400 opacity-70">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-slate-300">High Contrast Slate</span>
                    <Badge variant="default" size="sm">Preview</Badge>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Extra high-contrast borders for accessibility and reading outdoors.
                  </p>
                  <div className="mt-3 flex items-center gap-1.5">
                    <span className="w-4 h-4 rounded-full bg-black border border-slate-700" />
                    <span className="w-4 h-4 rounded-full bg-slate-800 border border-slate-700" />
                    <span className="w-4 h-4 rounded-full bg-emerald-400" />
                  </div>
                </div>
              </div>
            </div>

            {/* Accent Highlight Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Brand Accent Accentuation
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'emerald', label: 'Emerald (Productivity)', color: 'bg-emerald-500' },
                  { id: 'purple', label: 'Purple (Deep Focus)', color: 'bg-purple-500' },
                  { id: 'blue', label: 'Ocean (Calm)', color: 'bg-blue-500' },
                  { id: 'amber', label: 'Amber (Energy)', color: 'bg-amber-500' }
                ].map((item) => {
                  const isSelected = settings.accentColor === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSettings({ ...settings, accentColor: item.id })
                        triggerSuccess(`Accent theme set to ${item.label} (Mock State).`)
                      }}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all ${
                        isSelected
                          ? 'border-emerald-500/80 bg-slate-950 text-white'
                          : 'border-slate-800 bg-slate-950/50 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-full ${item.color}`} />
                      <span>{item.label}</span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* =========================================================================
          4. NOTIFICATIONS PREFERENCES
      ========================================================================= */}
      {activeTab === 'notifications' && (
        <Card className="p-6 space-y-6 bg-slate-900 border-slate-800">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-400" />
              Notifications & Study Reminders
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Simulated notification toggles. Browser notifications are not delivered over the network in demo mode.
            </p>
          </div>

          <div className="space-y-3">
            {/* 1. Daily Habit Reminder */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-bold text-white">Daily Evening Review</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Receive an evening check-in reminder before midnight if habits are pending.
                </p>
                {settings.dailyHabitReminder && (
                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">Trigger Time:</span>
                    <input
                      type="time"
                      value={settings.dailyReminderTime}
                      onChange={(e) => {
                        setSettings({ ...settings, dailyReminderTime: e.target.value })
                        triggerSuccess(`Daily reminder time set to ${e.target.value}`)
                      }}
                      className="bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleToggleNotification('dailyHabitReminder')}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none ${
                  settings.dailyHabitReminder ? 'bg-emerald-500' : 'bg-slate-800'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    settings.dailyHabitReminder ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {/* 2. Task Due-Date Reminders */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-bold text-white">Task Deadline Reminders</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Alert 60 minutes prior to scheduled task due times in Daily Planner.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleNotification('taskDueReminders')}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none ${
                  settings.taskDueReminders ? 'bg-emerald-500' : 'bg-slate-800'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    settings.taskDueReminders ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {/* 3. Focus Session Notifications */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-bold text-white">Focus Session Chimes</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Audio alerts when a Pomodoro timer block finishes and break begins.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleNotification('focusSessionAlerts')}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none ${
                  settings.focusSessionAlerts ? 'bg-emerald-500' : 'bg-slate-800'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    settings.focusSessionAlerts ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {/* 4. Weekly Productivity Summary */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-bold text-white">Weekly Performance Digest</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Receive a Monday morning breakdown of your weekly productivity score and habits.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleNotification('weeklyProductivitySummary')}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none ${
                  settings.weeklyProductivitySummary ? 'bg-emerald-500' : 'bg-slate-800'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    settings.weeklyProductivitySummary ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {/* 5. Achievement Notifications */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-bold text-white">Achievement & Streak Alerts</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Instant celebration banner when reaching level milestones or earning XP badges.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleNotification('achievementAlerts')}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none ${
                  settings.achievementAlerts ? 'bg-emerald-500' : 'bg-slate-800'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    settings.achievementAlerts ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </Card>
      )}

      {/* =========================================================================
          5. PRIVACY & SOCIAL VISIBILITY
      ========================================================================= */}
      {activeTab === 'privacy' && (
        <Card className="p-6 space-y-6 bg-slate-900 border-slate-800">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              Privacy & Social Visibility
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Control what classmates can see. Your specific habit and task names are strictly confidential.
            </p>
          </div>

          <div className="space-y-5">
            {/* Profile Visibility Tiers */}
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Profile Visibility Level
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    id: 'private',
                    title: 'Private Only',
                    desc: 'Hidden from classmate search and rank podiums.'
                  },
                  {
                    id: 'friends',
                    title: 'Friends Only (Default)',
                    desc: 'Only confirmed connections view weekly score and level.'
                  },
                  {
                    id: 'public',
                    title: 'Public Campus',
                    desc: 'Discoverable by students attending your university.'
                  }
                ].map((item) => {
                  const isSelected = settings.profileVisibility === item.id
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        setSettings({ ...settings, profileVisibility: item.id })
                        triggerSuccess(`Profile visibility set to ${item.title}.`)
                      }}
                      className={`p-4 rounded-xl border cursor-pointer select-none transition-all ${
                        isSelected
                          ? 'bg-emerald-500/10 border-emerald-500/50 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs text-white">{item.title}</span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">{item.desc}</p>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Leaderboard Opt-In Toggle */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-bold text-white">Show on Class Leaderboard</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Display your username, current level, and weekly XP on the peer leaderboard.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSettings({ ...settings, showOnLeaderboard: !settings.showOnLeaderboard })
                  triggerSuccess('Leaderboard preference updated.')
                }}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none ${
                  settings.showOnLeaderboard ? 'bg-emerald-500' : 'bg-slate-800'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                    settings.showOnLeaderboard ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {/* Privacy Guarantee Banner */}
            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 flex items-start gap-3">
              <Shield className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-200">Strict Data Boundary: </span>
                <span>
                  Student OS never exposes individual habit titles (e.g. &quot;LeetCode 215&quot;), task descriptions, journal notes, or detailed focus timestamps to other students.
                </span>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* =========================================================================
          6. FOCUS PREFERENCES
      ========================================================================= */}
      {activeTab === 'focus' && (
        <Card className="p-6 space-y-6 bg-slate-900 border-slate-800">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Timer className="w-4 h-4 text-emerald-400" />
              Focus Mode Timer Presets
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Configure default session durations for the Pomodoro timer in Focus Mode.
            </p>
          </div>

          <form onSubmit={handleSaveFocusPreferences} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Focus Duration */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  Focus Duration (Minutes)
                </label>
                <input
                  type="number"
                  min="10"
                  max="120"
                  value={settings.focusDurationMinutes}
                  onChange={(e) => setSettings({ ...settings, focusDurationMinutes: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Recommended: 25 mins (Pomodoro) or 50 mins (Deep Work).
                </span>
              </div>

              {/* Short Break */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  Short Break (Minutes)
                </label>
                <input
                  type="number"
                  min="2"
                  max="30"
                  value={settings.shortBreakMinutes}
                  onChange={(e) => setSettings({ ...settings, shortBreakMinutes: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Recommended: 5 mins after standard focus sprint.
                </span>
              </div>

              {/* Long Break */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  Long Break (Minutes)
                </label>
                <input
                  type="number"
                  min="5"
                  max="60"
                  value={settings.longBreakMinutes}
                  onChange={(e) => setSettings({ ...settings, longBreakMinutes: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
                />
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Recommended: 15–20 mins for full recovery.
                </span>
              </div>

              {/* Long Break Interval */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  Long Break Interval
                </label>
                <select
                  value={settings.longBreakInterval}
                  onChange={(e) => setSettings({ ...settings, longBreakInterval: Number(e.target.value) })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value={2}>Every 2 sessions</option>
                  <option value={3}>Every 3 sessions</option>
                  <option value={4}>Every 4 sessions (Classic)</option>
                  <option value={5}>Every 5 sessions</option>
                </select>
                <span className="text-[11px] text-slate-400 mt-1 block">
                  Sessions required before triggering a long rest period.
                </span>
              </div>
            </div>

            {/* Additional Focus Toggles */}
            <div className="pt-2 space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-white">Auto-Start Breaks</p>
                  <p className="text-[11px] text-slate-400">Automatically start countdown when focus timer elapses</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, autoStartBreaks: !settings.autoStartBreaks })}
                  className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none ${
                    settings.autoStartBreaks ? 'bg-emerald-500' : 'bg-slate-800'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                      settings.autoStartBreaks ? 'left-6' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-white">Audio Chimes</p>
                  <p className="text-[11px] text-slate-400">Play subtle gong tone at completion</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, soundAlerts: !settings.soundAlerts })}
                  className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none ${
                    settings.soundAlerts ? 'bg-emerald-500' : 'bg-slate-800'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-transform ${
                      settings.soundAlerts ? 'left-6' : 'left-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                Timer defaults update your local Focus Mode preset
              </span>
              <Button type="submit" variant="primary" size="sm">
                Apply Focus Defaults
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* =========================================================================
          7. PASS & SESSION
      ========================================================================= */}
      {activeTab === 'session' && (
        <div className="space-y-6">
          {/* Active Pass Banner */}
          <div className="p-6 rounded-2xl bg-gradient-to-br from-emerald-950/60 via-slate-900 to-slate-950 border border-emerald-500/30 relative overflow-hidden">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="emerald" size="sm">Active Student Pass</Badge>
                  <span className="text-xs text-slate-400">Valid until Aug 31, 2026</span>
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-white">
                  3-Month Semester Pass (Premium)
                </h3>
                <p className="text-xs text-slate-300 mt-1 max-w-xl">
                  Full student access active: includes Pomodoro timers, AI routine coaching, 365-day heatmap analysis, and peer podium rankings.
                </p>
              </div>
              <div className="text-right sm:self-center shrink-0">
                <span className="text-2xl font-black text-emerald-400">{mockUser.daysRemaining}</span>
                <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Days Remaining</p>
              </div>
            </div>
          </div>

          {/* Account & Session Controls */}
          <Card className="p-6 space-y-4 bg-slate-900 border-slate-800">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-base font-bold text-white">Student Session & Data</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Manage your active local session and export records.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Signed In As</span>
                <p className="text-white font-bold mt-0.5">{mockUser.displayName}</p>
                <p className="text-slate-400 text-[11px] mt-0.5">{mockUser.email}</p>
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/80">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Session Origin</span>
                <p className="text-emerald-400 font-bold mt-0.5">Frontend Mock Session</p>
                <p className="text-slate-400 text-[11px] mt-0.5">Local React State • Isolated</p>
              </div>
            </div>

            {/* Actions: Export & Sign Out */}
            <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <Button
                variant="secondary"
                size="sm"
                icon={Download}
                disabled={exporting}
                onClick={handleExportData}
              >
                {exporting ? 'Packaging Archive...' : 'Export Local JSON Data'}
              </Button>

              <Button
                variant="outline"
                size="sm"
                icon={LogOut}
                disabled={isLoggingOut}
                onClick={handleSignOut}
                className="w-full sm:w-auto text-rose-400 border-rose-500/30 hover:bg-rose-500/10"
              >
                {isLoggingOut ? 'Signing Out...' : 'Sign Out'}
              </Button>
            </div>
          </Card>

          {/* Account Deletion Info (Disallowed in demo) */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/60 text-xs text-slate-400 flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-300">Account Deletion Policy: </span>
              <span>
                Permanent account deletion is disabled in this demonstration build. In production deployment, students can initiate data deletion through university compliance and verified email confirmation.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Settings
