import React, { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import { useTheme } from '../hooks/useTheme.js'
import { authApi, subscriptionsApi, paymentsApi, usersApi, getApiErrorMessage } from '../services/api.js'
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
  Sliders,
  Loader2
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { GoogleSignInButton } from '../components/GoogleSignInButton.jsx'

const getPrefsKey = (userId) =>
  userId ? `eupresia_preferences_${userId}` : 'eupresia_preferences_guest'

// Initial default settings state
const DEFAULT_SETTINGS = {
  // Account & Regional
  timezone: 'Asia/Kolkata',
  dateFormat: 'YYYY-MM-DD',
  weekStartsOn: 'Monday',
  language: 'en-US',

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

const loadStoredPreferences = (userId) => {
  try {
    const raw = localStorage.getItem(getPrefsKey(userId))
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_SETTINGS, ...parsed }
  } catch {
    return DEFAULT_SETTINGS
  }
}

const persistLocalPreferences = (userId, nextSettings) => {
  try {
    localStorage.setItem(getPrefsKey(userId), JSON.stringify(nextSettings))
  } catch {
    // Ignore storage quota errors
  }
}

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true)
      return
    }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

export const Settings = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user: authUser, setUser, logout } = useAuth()
  const { themeMode, setThemeMode } = useTheme()
  const initialTab = searchParams.get('tab') || 'account'
  const [activeTab, setActiveTab] = useState(initialTab)
  const [settings, setSettings] = useState(() => loadStoredPreferences(authUser?.id))
  const [saveFeedback, setSaveFeedback] = useState({ type: '', text: '' })
  const [exporting, setExporting] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const [plans, setPlans] = useState([])
  const [entitlement, setEntitlement] = useState(null)
  const [billingHistory, setBillingHistory] = useState({ subscriptions: [], payments: [] })
  const [billingLoading, setBillingLoading] = useState(false)
  const [checkoutBusyPlan, setCheckoutBusyPlan] = useState('')
  const [paymentMessage, setPaymentMessage] = useState({ type: '', text: '' })
  const [deactivateBusy, setDeactivateBusy] = useState(false)
  const [deactivateError, setDeactivateError] = useState('')
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [verifyBusy, setVerifyBusy] = useState(false)
  const [verifyFeedback, setVerifyFeedback] = useState('')
  const [linkBusy, setLinkBusy] = useState(false)
  const [linkFeedback, setLinkFeedback] = useState({ type: '', text: '' })

  const loadSubscriptionData = useCallback(async () => {
    setBillingLoading(true)
    try {
      const [plansRes, curRes, histRes] = await Promise.all([
        subscriptionsApi.getPlans(),
        subscriptionsApi.getCurrent(),
        subscriptionsApi.getHistory()
      ])
      setPlans(plansRes.data?.data?.plans || [])
      setEntitlement(curRes.data?.data || null)
      setBillingHistory(histRes.data?.data || { subscriptions: [], payments: [] })
    } catch {
      // Keep UI resilient
    } finally {
      setBillingLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      usersApi.getProfile().catch(() => null),
      subscriptionsApi.getPlans().catch(() => null),
      subscriptionsApi.getCurrent().catch(() => null),
      subscriptionsApi.getHistory().catch(() => null)
    ])
      .then(([profileRes, plansRes, curRes, histRes]) => {
        if (cancelled) return
        const remoteUser = profileRes?.data?.data?.user
        const basePrefs = loadStoredPreferences(remoteUser?.id || authUser?.id)
        if (remoteUser) {
          setSettings(() => {
            const rawWeek = remoteUser.preferences?.weekStartsOn
            const weekVal =
              rawWeek === 'sunday' ? 'Sunday' : rawWeek === 'saturday' ? 'Saturday' : 'Monday'
            const hydrated = {
              ...basePrefs,
              timezone: remoteUser.timezone || basePrefs.timezone,
              weekStartsOn: weekVal,
              profileVisibility: remoteUser.visibility || basePrefs.profileVisibility,
              showOnLeaderboard:
                typeof remoteUser.preferences?.leaderboardOptIn === 'boolean'
                  ? remoteUser.preferences.leaderboardOptIn
                  : basePrefs.showOnLeaderboard
            }
            persistLocalPreferences(remoteUser.id || authUser?.id, hydrated)
            return hydrated
          })
        }
        if (plansRes) setPlans(plansRes.data?.data?.plans || [])
        if (curRes) setEntitlement(curRes.data?.data || null)
        if (histRes) setBillingHistory(histRes.data?.data || { subscriptions: [], payments: [] })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [authUser?.id])

  const handleStartCheckout = async (planCode) => {
    if (checkoutBusyPlan) return
    setCheckoutBusyPlan(planCode)
    setPaymentMessage({ type: '', text: '' })
    try {
      const orderRes = await paymentsApi.createOrder(planCode)
      const order = orderRes.data?.data
      if (!order) throw new Error('Order creation returned empty payload.')

      if (!order.gatewayConfigured || !order.keyId) {
        setPaymentMessage({
          type: 'info',
          text: `Test order ${order.orderId} created (${order.planName} • ₹${order.amountInr}), but Razorpay live/test credentials (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on the server.`
        })
        await loadSubscriptionData()
        return
      }

      const scriptLoaded = await loadRazorpayScript()
      if (!scriptLoaded || !window.Razorpay) {
        setPaymentMessage({
          type: 'error',
          text: 'Unable to load Razorpay Checkout script. Check your network connection.'
        })
        return
      }

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'EUPRESIA',
        description: `${order.planName} (${order.durationDays} days)`,
        order_id: order.orderId,
        prefill: {
          name: authUser?.displayName || authUser?.username || '',
          email: authUser?.email || ''
        },
        theme: { color: '#A58C69' },
        modal: {
          ondismiss: () => {
            setPaymentMessage({
              type: 'info',
              text: 'Checkout was closed before payment completion. No amount was charged.'
            })
          }
        },
        handler: async (response) => {
          try {
            await paymentsApi.verifyPayment({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature
            })
            setPaymentMessage({
              type: 'success',
              text: `${order.planName} activated! Your EUPRESIA Premium pass is now active.`
            })
            await loadSubscriptionData()
          } catch (verifyErr) {
            setPaymentMessage({
              type: 'error',
              text: getApiErrorMessage(verifyErr, 'Payment verification failed.')
            })
          }
        }
      })

      rzp.on('payment.failed', (failResp) => {
        setPaymentMessage({
          type: 'error',
          text: failResp?.error?.description || 'Razorpay payment failed or was cancelled.'
        })
      })

      rzp.open()
    } catch (err) {
      setPaymentMessage({
        type: 'error',
        text: getApiErrorMessage(err, 'Unable to initiate checkout.')
      })
    } finally {
      setCheckoutBusyPlan('')
    }
  }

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
    setSaveFeedback({ type: 'success', text: message })
  }

  const triggerError = (message) => {
    setSaveFeedback({ type: 'error', text: message })
  }

  // Save handlers per section
  const handleSaveAccountPreferences = async (e) => {
    e.preventDefault()
    try {
      await usersApi.updateProfile({
        timezone: settings.timezone,
        preferences: {
          weekStartsOn: settings.weekStartsOn.toLowerCase()
        }
      })
      persistLocalPreferences(authUser?.id, settings)
      triggerSuccess('Timezone and calendar preferences saved to your account.')
    } catch (err) {
      triggerError(getApiErrorMessage(err, 'Failed to save preferences.'))
    }
  }

  const handleUpdateVisibility = async (visibilityValue, label) => {
    const previous = settings.profileVisibility
    setSettings((prev) => ({ ...prev, profileVisibility: visibilityValue }))
    try {
      await usersApi.updateProfile({ visibility: visibilityValue })
      triggerSuccess(`Profile visibility saved as ${label}.`)
    } catch (err) {
      setSettings((prev) => ({ ...prev, profileVisibility: previous }))
      triggerError(getApiErrorMessage(err, 'Failed to update visibility.'))
    }
  }

  const handleToggleLeaderboardOptIn = async () => {
    const previous = settings.showOnLeaderboard
    const nextVal = !previous
    setSettings((prev) => ({ ...prev, showOnLeaderboard: nextVal }))
    try {
      await usersApi.updateProfile({ preferences: { leaderboardOptIn: nextVal } })
      triggerSuccess('Leaderboard opt-in preference saved.')
    } catch (err) {
      setSettings((prev) => ({ ...prev, showOnLeaderboard: previous }))
      triggerError(getApiErrorMessage(err, 'Failed to update leaderboard preference.'))
    }
  }

  const handleLinkGoogleCredential = async (idToken) => {
    if (linkBusy) return
    setLinkBusy(true)
    setLinkFeedback({ type: '', text: '' })
    try {
      const response = await authApi.linkGoogle(idToken)
      const updatedUser = response.data?.data?.user
      if (updatedUser) {
        setUser(updatedUser)
      }
      setLinkFeedback({
        type: 'success',
        text: 'Google account linked cleanly.'
      })
    } catch (err) {
      setLinkFeedback({
        type: 'error',
        text: getApiErrorMessage(err, 'Unable to link Google account.')
      })
    } finally {
      setLinkBusy(false)
    }
  }

  const handleDeactivateAccount = async (e) => {
    e.preventDefault()
    if (deactivateBusy) return
    setDeactivateBusy(true)
    setDeactivateError('')
    try {
      await usersApi.deactivateAccount()
      await logout().catch(() => {})
      navigate('/login', { replace: true })
    } catch (err) {
      setDeactivateError(getApiErrorMessage(err, 'Unable to deactivate account.'))
    } finally {
      setDeactivateBusy(false)
    }
  }

  const handleRequestEmailVerification = async () => {
    if (verifyBusy) return
    setVerifyBusy(true)
    setVerifyFeedback('')
    try {
      const res = await authApi.requestVerification()
      setVerifyFeedback(
        res.data?.message || 'Verification instructions have been prepared for your email.'
      )
    } catch (err) {
      setVerifyFeedback(getApiErrorMessage(err, 'Unable to request email verification.'))
    } finally {
      setVerifyBusy(false)
    }
  }

  const handleDeleteAccount = async (e) => {
    e.preventDefault()
    if (deleteBusy || deleteConfirmation.trim() !== 'DELETE') {
      return
    }
    setDeleteBusy(true)
    setDeleteError('')
    try {
      await usersApi.deleteAccount({
        confirmationText: deleteConfirmation.trim()
      })
      await logout().catch(() => {})
      navigate('/login', { replace: true })
    } catch (err) {
      setDeleteError(getApiErrorMessage(err, 'Unable to delete account.'))
    } finally {
      setDeleteBusy(false)
    }
  }

  const handleSaveFocusPreferences = (e) => {
    e.preventDefault()
    // Validate focus ranges
    const focus = Math.max(10, Math.min(120, Number(settings.focusDurationMinutes) || 25))
    const sBreak = Math.max(2, Math.min(30, Number(settings.shortBreakMinutes) || 5))
    const lBreak = Math.max(5, Math.min(60, Number(settings.longBreakMinutes) || 15))
    const interval = Math.max(2, Math.min(10, Number(settings.longBreakInterval) || 4))

    setSettings((prev) => {
      const next = {
        ...prev,
        focusDurationMinutes: focus,
        shortBreakMinutes: sBreak,
        longBreakMinutes: lBreak,
        longBreakInterval: interval
      }
      persistLocalPreferences(authUser?.id, next)
      return next
    })

    triggerSuccess('Focus timer defaults saved to your browser preferences.')
  }

  const handleToggleNotification = async (key) => {
    let nextPrefs = null
    setSettings((prev) => {
      nextPrefs = {
        ...prev,
        [key]: !prev[key]
      }
      persistLocalPreferences(authUser?.id, nextPrefs)
      return nextPrefs
    })
    try {
      const anyEnabled = Boolean(
        nextPrefs?.dailyHabitReminder ||
          nextPrefs?.taskDueReminders ||
          nextPrefs?.focusSessionAlerts ||
          nextPrefs?.weeklyProductivitySummary ||
          nextPrefs?.achievementAlerts
      )
      await usersApi.updateProfile({ preferences: { notificationsEnabled: anyEnabled } })
      triggerSuccess('Notification preference updated.')
    } catch (err) {
      triggerError(getApiErrorMessage(err, 'Saved in browser, but failed to sync notification setting.'))
    }
  }

  const handleResetDefaults = () => {
    setSettings(DEFAULT_SETTINGS)
    persistLocalPreferences(authUser?.id, DEFAULT_SETTINGS)
    triggerSuccess('All local preferences restored to default values.')
  }

  const handleExportData = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const res = await usersApi.exportData()
      const exported = res.data?.data
      if (!exported) {
        throw new Error('Export did not return account data.')
      }
      const exportPayload = {
        ...exported,
        browserPreferences: settings
      }

      const dataStr =
        'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportPayload, null, 2))
      const downloadAnchor = document.createElement('a')
      downloadAnchor.setAttribute('href', dataStr)
      downloadAnchor.setAttribute(
        'download',
        `eupresia_export_${exported.user?.username || authUser?.username || 'student'}.json`
      )
      document.body.appendChild(downloadAnchor)
      downloadAnchor.click()
      downloadAnchor.remove()
      triggerSuccess('Your account data export is ready.')
    } catch (err) {
      triggerError(getApiErrorMessage(err, 'Unable to export account data.'))
    } finally {
      setExporting(false)
    }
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
              <Sliders className="w-3 h-3 text-[var(--text-primary)]" />
              Settings
            </Badge>
            <Badge variant="default" size="sm">
              Browser Preferences
            </Badge>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Settings & Preferences
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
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

      {/* Feedback Banner */}
      {saveFeedback.text && (
        <div
          role={saveFeedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3 rounded-xl border text-xs flex items-center justify-between shadow-sm animate-in fade-in duration-150 ${
            saveFeedback.type === 'error'
              ? 'bg-rose-500/10 border-rose-500/40 text-[var(--text-primary)]'
              : 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)]'
          }`}
        >
          <div className="flex items-center gap-2">
            {saveFeedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
            )}
            <span className="font-semibold">{saveFeedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveFeedback({ type: '', text: '' })}
            aria-label="Dismiss message"
            className="text-[var(--text-primary)] hover:text-[var(--text-primary)] ml-2 text-xs cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Settings Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[var(--border-default)] scrollbar-none">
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
                  ? 'bg-[var(--bg-cream)] text-[var(--text-primary)] border border-[var(--border-default)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] border border-transparent'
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
        <Card className="p-6 space-y-6 bg-[var(--bg-surface)] border-[var(--border-default)]">
          <div className="border-b border-[var(--border-default)] pb-4">
            <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[var(--text-primary)]" />
              Account & Regional Preferences
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Configure date formats and timezone anchors. Streaks calculate according to your selected timezone cut-off.
            </p>
          </div>

          <form onSubmit={handleSaveAccountPreferences} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Timezone */}
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                  Timezone Anchor
                </label>
                <select
                  value={settings.timezone}
                  onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                  className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
                >
                  <option value="Asia/Kolkata">Asia/Kolkata (IST, UTC+05:30) [Default]</option>
                  <option value="America/New_York">America/New_York (EST, UTC-05:00)</option>
                  <option value="America/Los_Angeles">America/Los_Angeles (PST, UTC-08:00)</option>
                  <option value="Europe/London">Europe/London (GMT/BST, UTC+00:00)</option>
                  <option value="Asia/Dubai">Asia/Dubai (GST, UTC+04:00)</option>
                  <option value="Asia/Singapore">Asia/Singapore (SGT, UTC+08:00)</option>
                </select>
                <span className="text-[11px] text-[var(--text-secondary)] mt-1 block">
                  Local display anchor only. Does not alter backend server clock.
                </span>
              </div>

              {/* Date Format */}
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                  Date Format
                </label>
                <select
                  value={settings.dateFormat}
                  onChange={(e) => setSettings({ ...settings, dateFormat: e.target.value })}
                  className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
                >
                  <option value="YYYY-MM-DD">YYYY-MM-DD (ISO 8601 • 2026-11-06)</option>
                  <option value="DD/MM/YYYY">DD/MM/YYYY (UK / India • 06/11/2026)</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY (US Standard • 11/06/2026)</option>
                </select>
                <span className="text-[11px] text-[var(--text-secondary)] mt-1 block">
                  Controls how calendar dates render across planner and habits.
                </span>
              </div>

              {/* First Day of Week */}
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                  First Day of Week
                </label>
                <select
                  value={settings.weekStartsOn}
                  onChange={(e) => setSettings({ ...settings, weekStartsOn: e.target.value })}
                  className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
                >
                  <option value="Monday">Monday (Academic Standard)</option>
                  <option value="Sunday">Sunday</option>
                  <option value="Saturday">Saturday</option>
                </select>
                <span className="text-[11px] text-[var(--text-secondary)] mt-1 block">
                  Determines weekly rhythm columns in Daily Planner and Analysis.
                </span>
              </div>

              {/* Language */}
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                  Interface Language
                </label>
                <select
                  value={settings.language}
                  onChange={(e) => setSettings({ ...settings, language: e.target.value })}
                  className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
                >
                  <option value="en-US">English (Academic Standard)</option>
                </select>
                <span className="text-[11px] text-[var(--text-secondary)] mt-1 block">
                  Additional student localized languages planned for future versions.
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-default)] flex items-center justify-between">
              <span className="text-[11px] text-[var(--text-secondary)]">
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
        <Card className="p-6 space-y-6 bg-[var(--bg-surface)] border-[var(--border-default)]">
          <div className="border-b border-[var(--border-default)] pb-4">
            <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Palette className="w-4 h-4 text-[var(--accent-primary)]" />
              Appearance & Theme
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Choose between Light Mode, Dark Mode, or automatic system appearance. Changes apply immediately across all pages.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-2">
                Theme Preference
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    id: 'light',
                    title: 'Light Mode',
                    desc: 'Soft beige (#E9E2D5) canvas with warm ivory (#FAF8F3) panels and espresso taupe (#8E7351) accents.',
                    swatches: ['bg-[#E9E2D5]', 'bg-[#FAF8F3]', 'bg-[#8E7351]']
                  },
                  {
                    id: 'dark',
                    title: 'Dark Mode',
                    desc: 'Warm dark beige (#1E1A16) canvas with espresso (#29241E) panels and sand (#C4AE8D) accents.',
                    swatches: ['bg-[#1E1A16]', 'bg-[#29241E]', 'bg-[#C4AE8D]']
                  },
                  {
                    id: 'system',
                    title: 'System Auto',
                    desc: 'Automatically switches between Light and Dark beige themes.',
                    swatches: ['bg-[#E9E2D5]', 'bg-[#1E1A16]', 'bg-[#C4AE8D]']
                  }
                ].map((opt) => {
                  const active = themeMode === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={async () => {
                        setThemeMode(opt.id)
                        try {
                          await usersApi.updateProfile({ preferences: { theme: opt.id } })
                          triggerSuccess(`Theme updated to ${opt.title}.`)
                        } catch (err) {
                          triggerError(
                            getApiErrorMessage(err, 'Theme updated locally, but failed to sync to account.')
                          )
                        }
                      }}
                      className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[var(--border-active)] bg-[var(--bg-cream)]'
                          : 'border-[var(--border-default)] bg-[var(--bg-secondary)] hover:border-[var(--border-active)]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-semibold text-sm text-[var(--text-primary)]">
                          {opt.title}
                        </span>
                        {active && <Badge variant="brown" size="sm">Active</Badge>}
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {opt.desc}
                      </p>
                      <div className="mt-3 flex items-center gap-1.5">
                        {opt.swatches.map((sw, idx) => (
                          <span
                            key={idx}
                            className={`w-4 h-4 rounded-full ${sw} border border-[var(--border-default)]`}
                          />
                        ))}
                      </div>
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
        <Card className="p-6 space-y-6 bg-[var(--bg-surface)] border-[var(--border-default)]">
          <div className="border-b border-[var(--border-default)] pb-4">
            <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--text-primary)]" />
              Notifications & Study Reminders
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Notification preferences are saved locally in your browser.
            </p>
          </div>

          <div className="space-y-3">
            {/* 1. Daily Habit Reminder */}
            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-start justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">Daily Evening Review</p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Receive an evening check-in reminder before midnight if habits are pending.
                </p>
                {settings.dailyHabitReminder && (
                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-[11px] text-[var(--text-secondary)]">Trigger Time:</span>
                    <input
                      type="time"
                      value={settings.dailyReminderTime}
                      onChange={(e) => {
                        const nextVal = e.target.value
                        setSettings((prev) => {
                          const next = { ...prev, dailyReminderTime: nextVal }
                          persistLocalPreferences(authUser?.id, next)
                          return next
                        })
                        triggerSuccess(`Daily reminder time set to ${nextVal}`)
                      }}
                      className="bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-lg px-2.5 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
                    />
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleToggleNotification('dailyHabitReminder')}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                  settings.dailyHabitReminder ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-default)]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-[#F8F5EF] shadow-xs absolute top-1 transition-transform ${
                    settings.dailyHabitReminder ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {/* 2. Task Due-Date Reminders */}
            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">Task Deadline Reminders</p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Alert 60 minutes prior to scheduled task due times in Daily Planner.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleNotification('taskDueReminders')}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                  settings.taskDueReminders ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-default)]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-[#F8F5EF] shadow-xs absolute top-1 transition-transform ${
                    settings.taskDueReminders ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {/* 3. Focus Session Notifications */}
            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">Focus Session Chimes</p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Audio alerts when a Pomodoro timer block finishes and break begins.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleNotification('focusSessionAlerts')}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                  settings.focusSessionAlerts ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-default)]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-[#F8F5EF] shadow-xs absolute top-1 transition-transform ${
                    settings.focusSessionAlerts ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {/* 4. Weekly Productivity Summary */}
            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">Weekly Performance Digest</p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Receive a Monday morning breakdown of your weekly productivity score and habits.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleNotification('weeklyProductivitySummary')}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                  settings.weeklyProductivitySummary ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-default)]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-[#F8F5EF] shadow-xs absolute top-1 transition-transform ${
                    settings.weeklyProductivitySummary ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {/* 5. Achievement Notifications */}
            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">Achievement & Streak Alerts</p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Instant celebration banner when reaching level milestones or earning XP badges.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleNotification('achievementAlerts')}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                  settings.achievementAlerts ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-default)]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-[#F8F5EF] shadow-xs absolute top-1 transition-transform ${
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
        <Card className="p-6 space-y-6 bg-[var(--bg-surface)] border-[var(--border-default)]">
          <div className="border-b border-[var(--border-default)] pb-4">
            <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[var(--text-primary)]" />
              Privacy & Social Visibility
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Control what classmates can see. Your specific habit and task names are strictly confidential.
            </p>
          </div>

          <div className="space-y-5">
            {/* Profile Visibility Tiers */}
            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-2">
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
                      onClick={() => handleUpdateVisibility(item.id, item.title)}
                      className={`p-4 rounded-xl border cursor-pointer select-none transition-all ${
                        isSelected
                          ? 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)]'
                          : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-default)]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs text-[var(--text-primary)]">{item.title}</span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[var(--text-primary)]" />}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">{item.desc}</p>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Leaderboard Opt-In Toggle */}
            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-4">
              <div>
                <p className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">Show on Class Leaderboard</p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Display your username, current level, and weekly XP on the peer leaderboard.
                </p>
              </div>
              <button
                type="button"
                onClick={handleToggleLeaderboardOptIn}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                  settings.showOnLeaderboard ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-default)]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded-full bg-[#F8F5EF] shadow-xs absolute top-1 transition-transform ${
                    settings.showOnLeaderboard ? 'left-6' : 'left-1'
                  }`}
                />
              </button>
            </div>

            {/* Privacy Guarantee Banner */}
            <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-secondary)] flex items-start gap-3">
              <Shield className="w-4 h-4 text-[var(--text-primary)] shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-[var(--text-primary)]">Strict Data Boundary: </span>
                <span>
                  EUPRESIA never exposes individual habit titles (e.g. &quot;LeetCode 215&quot;), task descriptions, journal notes, or detailed focus timestamps to other students.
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
        <Card className="p-6 space-y-6 bg-[var(--bg-surface)] border-[var(--border-default)]">
          <div className="border-b border-[var(--border-default)] pb-4">
            <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Timer className="w-4 h-4 text-[var(--text-primary)]" />
              Focus Mode Timer Presets
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Configure default session durations for the Pomodoro timer in Focus Mode.
            </p>
          </div>

          <form onSubmit={handleSaveFocusPreferences} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Focus Duration */}
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                  Focus Duration (Minutes)
                </label>
                <input
                  type="number"
                  min="10"
                  max="120"
                  value={settings.focusDurationMinutes}
                  onChange={(e) => setSettings({ ...settings, focusDurationMinutes: e.target.value })}
                  className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
                />
                <span className="text-[11px] text-[var(--text-secondary)] mt-1 block">
                  Recommended: 25 mins (Pomodoro) or 50 mins (Deep Work).
                </span>
              </div>

              {/* Short Break */}
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                  Short Break (Minutes)
                </label>
                <input
                  type="number"
                  min="2"
                  max="30"
                  value={settings.shortBreakMinutes}
                  onChange={(e) => setSettings({ ...settings, shortBreakMinutes: e.target.value })}
                  className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
                />
                <span className="text-[11px] text-[var(--text-secondary)] mt-1 block">
                  Recommended: 5 mins after standard focus sprint.
                </span>
              </div>

              {/* Long Break */}
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                  Long Break (Minutes)
                </label>
                <input
                  type="number"
                  min="5"
                  max="60"
                  value={settings.longBreakMinutes}
                  onChange={(e) => setSettings({ ...settings, longBreakMinutes: e.target.value })}
                  className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
                />
                <span className="text-[11px] text-[var(--text-secondary)] mt-1 block">
                  Recommended: 15–20 mins for full recovery.
                </span>
              </div>

              {/* Long Break Interval */}
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                  Long Break Interval
                </label>
                <select
                  value={settings.longBreakInterval}
                  onChange={(e) => setSettings({ ...settings, longBreakInterval: Number(e.target.value) })}
                  className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
                >
                  <option value={2}>Every 2 sessions</option>
                  <option value={3}>Every 3 sessions</option>
                  <option value={4}>Every 4 sessions (Classic)</option>
                  <option value={5}>Every 5 sessions</option>
                </select>
                <span className="text-[11px] text-[var(--text-secondary)] mt-1 block">
                  Sessions required before triggering a long rest period.
                </span>
              </div>
            </div>

            {/* Additional Focus Toggles */}
            <div className="pt-2 space-y-3">
              <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[var(--text-primary)]">Auto-Start Breaks</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">Automatically start countdown when focus timer elapses</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => {
                      const next = { ...prev, autoStartBreaks: !prev.autoStartBreaks }
                      persistLocalPreferences(authUser?.id, next)
                      return next
                    })
                  }
                  className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                    settings.autoStartBreaks ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-default)]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full bg-[#F8F5EF] shadow-xs absolute top-1 transition-transform ${
                      settings.autoStartBreaks ? 'left-6' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[var(--text-primary)]">Audio Chimes</p>
                  <p className="text-[11px] text-[var(--text-secondary)]">Play subtle gong tone at completion</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSettings((prev) => {
                      const next = { ...prev, soundAlerts: !prev.soundAlerts }
                      persistLocalPreferences(authUser?.id, next)
                      return next
                    })
                  }
                  className={`w-11 h-6 rounded-full transition-colors relative shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                    settings.soundAlerts ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-default)]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full bg-[#F8F5EF] shadow-xs absolute top-1 transition-transform ${
                      settings.soundAlerts ? 'left-6' : 'left-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-default)] flex items-center justify-between">
              <span className="text-[11px] text-[var(--text-secondary)]">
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
          <div
            className={`p-6 rounded-2xl border relative overflow-hidden ${
              entitlement?.isPremium
                ? 'bg-[var(--bg-cream)] border-[var(--border-default)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-default)]'
            }`}
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant={entitlement?.isPremium ? 'emerald' : 'default'} size="sm">
                    {entitlement?.isLifetime || entitlement?.isPlatformOwner
                      ? 'Lifetime Premium • Platform Owner'
                      : entitlement?.isPremium
                      ? 'Active Student Pass'
                      : 'Free Starter Plan'}
                  </Badge>
                  {!entitlement?.isLifetime && entitlement?.endsAt && (
                    <span className="text-xs text-[var(--text-secondary)]">
                      Valid until {new Date(entitlement.endsAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
                  {entitlement?.planName || 'Free Starter'}
                </h3>
                <p className="text-xs text-[var(--text-primary)] mt-1 max-w-xl">
                  {entitlement?.isLifetime || entitlement?.isPlatformOwner
                    ? 'Permanent platform owner access active: unlimited habits, goals, full analytics trends, and no billing required.'
                    : entitlement?.isPremium
                    ? 'Full student access active: unlimited habits, full analytics, and priority support.'
                    : `Free tier active: up to ${entitlement?.activeHabitsLimit ?? 5} active habits, planner, focus timer, and heatmap.`}
                </p>
              </div>
              <div className="text-right sm:self-center shrink-0">
                <span className="text-2xl font-black text-[var(--text-primary)]">
                  {entitlement?.isLifetime || entitlement?.isPlatformOwner
                    ? '∞'
                    : entitlement?.isPremium
                    ? entitlement.daysRemaining
                    : 'Free'}
                </span>
                <p className="text-[11px] uppercase tracking-wider text-[var(--text-secondary)] font-semibold">
                  {entitlement?.isLifetime || entitlement?.isPlatformOwner
                    ? 'Permanent Access'
                    : entitlement?.isPremium
                    ? 'Days Remaining'
                    : 'Current Tier'}
                </p>
              </div>
            </div>
          </div>

          {paymentMessage.text && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                paymentMessage.type === 'success'
                  ? 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)]'
                  : paymentMessage.type === 'error'
                  ? 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-primary)]'
                  : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-primary)]'
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{paymentMessage.text}</span>
            </div>
          )}

          {/* Prepaid Passes (Razorpay) — hidden for permanent platform owner */}
          {entitlement?.isLifetime || entitlement?.isPlatformOwner ? (
            <Card className="p-6 space-y-2 bg-[var(--bg-surface)] border-[var(--border-default)]">
              <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Shield className="w-4 h-4 text-[var(--text-primary)]" />
                Permanent Owner Entitlement
              </h2>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                This verified Google platform owner account includes permanent Lifetime Premium access.
                Subscription purchases and Razorpay checkout are permanently bypassed.
              </p>
            </Card>
          ) : (
            <Card className="p-6 space-y-4 bg-[var(--bg-surface)] border-[var(--border-default)]">
              <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-3">
                <div>
                  <h2 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[var(--text-primary)]" />
                    Prepaid EUPRESIA Passes
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    One-time INR passes with zero recurring auto-debit surprises.
                  </p>
                </div>
                {billingLoading && <Loader2 className="w-4 h-4 animate-spin text-[var(--text-primary)]" />}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {plans
                  .filter((p) => p.planCode !== 'free')
                  .map((plan) => (
                    <div
                      key={plan.planCode}
                      className={`p-4 rounded-xl border flex flex-col justify-between ${
                        plan.isPopular
                          ? 'bg-[var(--bg-cream)] border-[var(--border-default)]'
                          : 'bg-[var(--bg-secondary)] border-[var(--border-default)]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-bold text-sm text-[var(--text-primary)]">{plan.name}</span>
                          {plan.savingsBadge && (
                            <Badge variant="emerald" size="sm">{plan.savingsBadge}</Badge>
                          )}
                        </div>
                        <p className="text-2xl font-black text-[var(--text-primary)] mt-2">
                          ₹{plan.priceInr}
                          <span className="text-xs font-normal text-[var(--text-secondary)]"> / {plan.durationDays} days</span>
                        </p>
                        <ul className="mt-3 space-y-1.5 text-[11px] text-[var(--text-primary)]">
                          {plan.features.map((feat) => (
                            <li key={feat} className="flex items-center gap-1.5">
                              <Check className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <Button
                        variant={plan.isPopular ? 'primary' : 'outline'}
                        size="sm"
                        disabled={Boolean(checkoutBusyPlan)}
                        onClick={() => handleStartCheckout(plan.planCode)}
                        className="w-full mt-4"
                      >
                        {checkoutBusyPlan === plan.planCode ? 'Creating Order...' : `Get ${plan.name}`}
                      </Button>
                    </div>
                  ))}
              </div>
            </Card>
          )}

          {/* Payment & Subscription History */}
          {billingHistory.payments.length > 0 && (
            <Card className="p-6 space-y-3 bg-[var(--bg-surface)] border-[var(--border-default)]">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Payment History</h3>
              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {billingHistory.payments.map((p) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-semibold text-[var(--text-primary)]">{p.planCode}</span>
                      <span className="text-[var(--text-muted)] ml-2">({p.orderId})</span>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {new Date(p.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-[var(--text-primary)]">₹{p.amountInr}</span>
                      <Badge
                        variant={p.status === 'captured' ? 'emerald' : p.status === 'failed' ? 'rose' : 'default'}
                        size="sm"
                        className="ml-2"
                      >
                        {p.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Account & Session Controls */}
          <Card className="p-6 space-y-4 bg-[var(--bg-surface)] border-[var(--border-default)]">
            <div className="border-b border-[var(--border-default)] pb-3">
              <h2 className="text-base font-bold text-[var(--text-primary)]">Student Session & Data</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Manage your active authenticated session and export records.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                <span className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Signed In As</span>
                <p className="text-[var(--text-primary)] font-bold mt-0.5">
                  {authUser?.displayName || authUser?.username || 'Student'}
                </p>
                <p className="text-[var(--text-secondary)] text-[11px] mt-0.5">{authUser?.email || 'Authenticated'}</p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold text-[var(--text-secondary)] uppercase tracking-wider">Email Verification</span>
                  <p className="text-[var(--text-primary)] font-bold mt-0.5">
                    {authUser?.isEmailVerified ? 'Verified' : 'Not yet verified'}
                  </p>
                  <p className="text-[var(--text-secondary)] text-[11px] mt-0.5">
                    {authUser?.isEmailVerified ? 'Account email confirmed' : 'Request or enter verification token'}
                  </p>
                </div>
                {!authUser?.isEmailVerified && (
                  <div className="flex flex-col items-end gap-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={verifyBusy}
                      onClick={handleRequestEmailVerification}
                    >
                      {verifyBusy ? 'Preparing...' : 'Send Token'}
                    </Button>
                    <Link to="/verify-email" className="text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">
                      Enter token
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {verifyFeedback && (
              <p className="text-xs text-[var(--text-primary)] bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl p-3">
                {verifyFeedback}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-secondary)]">
              <Link to="/privacy" className="hover:text-[var(--text-primary)] underline">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-[var(--text-primary)] underline">Terms of Service</Link>
              <Link to="/support" className="hover:text-[var(--text-primary)] underline">Contact Support</Link>
            </div>

            {/* Actions: Export & Sign Out */}
            <div className="pt-3 border-t border-[var(--border-default)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <Button
                variant="secondary"
                size="sm"
                icon={Download}
                disabled={exporting}
                onClick={handleExportData}
              >
                {exporting ? 'Exporting Account Data...' : 'Export Account Data (JSON)'}
              </Button>

              <Button
                variant="outline"
                size="sm"
                icon={LogOut}
                disabled={isLoggingOut}
                onClick={handleSignOut}
                className="w-full sm:w-auto text-[var(--text-primary)] border-[var(--border-default)] hover:bg-[var(--bg-secondary)]"
              >
                {isLoggingOut ? 'Signing Out...' : 'Sign Out'}
              </Button>
            </div>
          </Card>

          {/* Google Sign-In Connection */}
          <Card className="p-6 space-y-4 bg-[var(--bg-surface)] border-[var(--border-default)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-default)] pb-3">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">Google Sign-In Connection</h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {authUser?.isGoogleLinked
                    ? `Connected with Google${authUser?.providerEmail ? ` (${authUser.providerEmail})` : ''}.`
                    : 'Link your matching Google account to sign in securely.'}
                </p>
              </div>
              <Badge variant={authUser?.isGoogleLinked ? 'success' : 'secondary'}>
                {authUser?.isGoogleLinked ? 'Linked' : 'Not linked'}
              </Badge>
            </div>

            {linkFeedback.text && (
              <div
                role={linkFeedback.type === 'error' ? 'alert' : 'status'}
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  linkFeedback.type === 'error'
                    ? 'bg-rose-500/10 border-rose-500/40 text-[var(--text-primary)]'
                    : 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)]'
                }`}
              >
                {linkFeedback.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
                )}
                <span>{linkFeedback.text}</span>
              </div>
            )}

            {authUser?.isGoogleLinked ? (
              <div className="text-xs text-[var(--text-secondary)]">
                Your EUPRESIA account uses Google-only sign-in with encrypted HttpOnly sessions.
              </div>
            ) : (
              <GoogleSignInButton
                onCredential={handleLinkGoogleCredential}
                onError={(message) => setLinkFeedback({ type: 'error', text: message })}
                disabled={linkBusy}
                isBusy={linkBusy}
              />
            )}
          </Card>

          {/* Account Deactivation */}
          <Card className="p-6 space-y-4 bg-[var(--bg-surface)] border border-[var(--border-default)]">
            <div className="border-b border-[var(--border-default)] pb-3">
              <h2 className="text-base font-bold text-[var(--text-primary)]">Deactivate Account</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Deactivating disables login and hides your profile while preserving audit integrity.
              </p>
            </div>
            {deactivateError && (
              <div
                role="alert"
                className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-[var(--text-primary)] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{deactivateError}</span>
              </div>
            )}
            <form onSubmit={handleDeactivateAccount} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <Button type="submit" variant="danger" size="sm" disabled={deactivateBusy}>
                {deactivateBusy ? 'Deactivating...' : 'Deactivate Account'}
              </Button>
            </form>
          </Card>

          {/* Permanent Account Deletion */}
          <Card className="p-6 space-y-4 bg-[var(--bg-surface)] border border-[var(--border-default)]">
            <div className="border-b border-[var(--border-default)] pb-3">
              <h2 className="text-base font-bold text-[var(--text-primary)]">Delete Account Permanently</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                Deleting your account immediately removes your personal habits, goals, tasks, focus sessions, XP history, and friend connections, and schedules full account erasure within 30 days. Payment and subscription records are retained solely for statutory tax and billing compliance.
              </p>
            </div>
            {deleteError && (
              <div
                role="alert"
                className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-[var(--text-primary)] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}
            <form onSubmit={handleDeleteAccount} className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-bold text-[var(--text-primary)] mb-1">Type DELETE to confirm</label>
                <input
                  type="text"
                  required
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  placeholder="DELETE"
                  className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--border-active)]"
                />
              </div>
              <Button
                type="submit"
                variant="danger"
                size="sm"
                disabled={deleteBusy || deleteConfirmation.trim() !== 'DELETE'}
              >
                {deleteBusy ? 'Deleting...' : 'Delete Account'}
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  )
}

export default Settings
