import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'
import { usersApi, habitsApi, getApiErrorMessage } from '../services/api.js'
import {
  Flame,
  Target,
  Clock,
  BarChart3,
  User,
  GraduationCap,
  Building2,
  BookOpen,
  Code2,
  Dumbbell,
  HeartPulse,
  Compass,
  ArrowRight,
  ArrowLeft,
  Check,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Info
} from 'lucide-react'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { Logo } from '../components/ui/Logo.jsx'

// Static options defined at module scope for purity and efficiency
const FOCUS_AREAS = [
  { id: 'academics', label: 'Academics', icon: BookOpen, desc: 'Coursework, exams & syllabus' },
  { id: 'coding', label: 'Coding', icon: Code2, desc: 'Algorithms, projects & open source' },
  { id: 'fitness', label: 'Fitness', icon: Dumbbell, desc: 'Workouts, sports & gym' },
  { id: 'growth', label: 'Personal Growth', icon: Compass, desc: 'Reading, languages & skills' },
  { id: 'health', label: 'Health', icon: HeartPulse, desc: 'Sleep, hydration & mindfulness' }
]

const FOCUS_DURATIONS = [
  { value: 25, label: '25 min', tag: 'Standard Pomodoro' },
  { value: 50, label: '50 min', tag: 'Deep Work Block' },
  { value: 90, label: '90 min', tag: 'Extended Sprint' }
]

const DAILY_TARGET_HOURS = [2, 3, 4, 5, 6]

const STARTER_HABITS = [
  { id: 'morning_study', title: 'Morning Study', desc: '45 mins focused study before 09:00 AM', category: 'Academics' },
  { id: 'daily_coding', title: 'Daily Coding', desc: 'Solve 1 algorithm problem or commit code', category: 'Coding' },
  { id: 'exercise', title: 'Exercise', desc: '30 mins resistance training or cardio', category: 'Fitness' },
  { id: 'reading', title: 'Reading', desc: 'Read 15 pages of core literature or papers', category: 'Growth' },
  { id: 'revision', title: 'Revision', desc: '20 mins spaced repetition of lecture notes', category: 'Academics' }
]

const ACADEMIC_YEARS = [
  'Year 1 (Freshman)',
  'Year 2 (Sophomore)',
  'Year 3 (Junior)',
  'Year 4 (Senior)',
  'Graduate / Masters',
  'Doctoral / PhD',
  'Other / Independent'
]

export const Onboarding = () => {
  const { user: authUser, isAuthenticated, checkAuth } = useAuth()
  const [currentStep, setCurrentStep] = useState(1)
  const [isSaving, setIsSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const draftKey = authUser?.id ? `eupresia_onboarding_draft_${authUser.id}` : null

  // Step 2 Form State (Student Profile) — strictly scoped per authenticated user ID
  const [profile, setProfile] = useState(() => {
    if (authUser?.id) {
      try {
        const saved = sessionStorage.getItem(`eupresia_onboarding_draft_${authUser.id}`)
        if (saved) {
          const parsed = JSON.parse(saved)
          if (parsed?.profile) return parsed.profile
        }
      } catch {
        // Ignore storage errors
      }
    }
    return {
      name: '',
      username: '',
      institution: '',
      degree: '',
      academicYear: 'Year 3 (Junior)'
    }
  })
  const [errors, setErrors] = useState({})

  // Step 3 Form State (Study Preferences)
  const [preferences, setPreferences] = useState({
    focusAreas: ['academics', 'coding'],
    focusDuration: 25,
    dailyTargetHours: 3,
    weekStartsOn: 'Monday'
  })

  // Step 4 Form State (Starter Habits)
  const [selectedHabits, setSelectedHabits] = useState(['morning_study', 'daily_coding'])

  // Step 5 Completion Modal State
  const [isFinished, setIsFinished] = useState(false)

  useEffect(() => {
    if (!isAuthenticated || !authUser) return
    setProfile((prev) => ({
      name: prev.name || authUser.displayName || authUser.name || '',
      username: prev.username || authUser.username || '',
      institution: prev.institution || authUser.institution || '',
      degree: prev.degree || authUser.degree || '',
      academicYear: prev.academicYear || authUser.academicYear || 'Year 3 (Junior)'
    }))
    if (authUser.preferences) {
      setPreferences((prev) => ({
        ...prev,
        focusAreas:
          Array.isArray(authUser.preferences.focusAreas) && authUser.preferences.focusAreas.length > 0
            ? authUser.preferences.focusAreas
            : prev.focusAreas,
        weekStartsOn: authUser.preferences.weekStartsOn === 'sunday' ? 'Sunday' : 'Monday'
      }))
    }
  }, [isAuthenticated, authUser])

  useEffect(() => {
    if (!draftKey) return
    try {
      sessionStorage.setItem(
        draftKey,
        JSON.stringify({ profile, preferences, selectedHabits })
      )
    } catch {
      // Ignore storage errors
    }
  }, [draftKey, profile, preferences, selectedHabits])

  // Step 2 Validation
  const validateStep2 = () => {
    const errs = {}
    const trimmedName = profile.name.trim()
    const trimmedUsername = profile.username.trim()

    if (!trimmedName) {
      errs.name = 'Display name is required.'
    } else if (trimmedName.length < 2) {
      errs.name = 'Display name must be at least 2 characters.'
    }

    if (!trimmedUsername) {
      errs.username = 'Student username is required.'
    } else if (!/^[a-zA-Z0-9_]{3,24}$/.test(trimmedUsername)) {
      errs.username = 'Username must be 3–24 characters (letters, numbers, underscore).'
    }

    return errs
  }

  const handleNext = () => {
    if (currentStep === 2) {
      const step2Errors = validateStep2()
      if (Object.keys(step2Errors).length > 0) {
        setErrors(step2Errors)
        return
      }
      setErrors({})
    }

    if (currentStep < 5) {
      setCurrentStep((prev) => prev + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const handleToggleFocusArea = (id) => {
    setPreferences((prev) => {
      const exists = prev.focusAreas.includes(id)
      if (exists) {
        // Keep at least one
        if (prev.focusAreas.length === 1) return prev
        return { ...prev, focusAreas: prev.focusAreas.filter((a) => a !== id) }
      }
      return { ...prev, focusAreas: [...prev.focusAreas, id] }
    })
  }

  const handleToggleHabit = (id) => {
    setSelectedHabits((prev) => {
      if (prev.includes(id)) {
        return prev.filter((h) => h !== id)
      }
      return [...prev, id]
    })
  }

  const handleRestart = () => {
    setCurrentStep(1)
    setIsFinished(false)
    setErrors({})
    setSubmitError('')
  }

  const handleCompleteOnboarding = async () => {
    if (isSaving) return
    setSubmitError('')

    if (!isAuthenticated) {
      setIsFinished(true)
      return
    }

    setIsSaving(true)
    try {
      await usersApi.updateProfile({
        displayName: profile.name.trim() || authUser?.displayName || 'Student',
        username: (profile.username.trim() || authUser?.username || '').toLowerCase(),
        institution: profile.institution.trim(),
        degree: profile.degree.trim(),
        academicYear: profile.academicYear,
        preferences: {
          focusAreas: preferences.focusAreas,
          weekStartsOn: preferences.weekStartsOn.toLowerCase()
        },
        onboardingCompleted: true
      })

      // Persist selected focus duration into user-scoped browser preferences
      try {
        const key = authUser?.id ? `eupresia_preferences_${authUser.id}` : 'eupresia_preferences_guest'
        const existing = JSON.parse(localStorage.getItem(key) || '{}')
        localStorage.setItem(
          key,
          JSON.stringify({ ...existing, focusDurationMinutes: preferences.focusDuration })
        )
      } catch {
        // Ignore storage errors
      }

      // Create selected starter habits (up to 5) on backend
      const existingHabitsRes = await habitsApi.list({ status: 'all' }).catch(() => null)
      const existingTitles = new Set(
        (existingHabitsRes?.data?.data?.habits || []).map((h) => h.title.toLowerCase())
      )
      const categoryMap = {
        Academics: 'study',
        Coding: 'skills',
        Fitness: 'fitness',
        Growth: 'personal'
      }
      for (const hid of selectedHabits.slice(0, 5)) {
        const starter = STARTER_HABITS.find((h) => h.id === hid)
        if (!starter || existingTitles.has(starter.title.toLowerCase())) continue
        await habitsApi
          .create({
            title: starter.title,
            description: starter.desc,
            category: categoryMap[starter.category] || 'study',
            scheduleType: 'daily',
            targetUnit: 'boolean',
            targetValue: 1
          })
          .catch(() => {})
      }

      try {
        if (draftKey) sessionStorage.removeItem(draftKey)
        sessionStorage.removeItem('eupresia_onboarding_draft')
      } catch {
        // Ignore storage errors
      }
      await checkAuth().catch(() => {})
      setIsFinished(true)
    } catch (err) {
      setSubmitError(getApiErrorMessage(err, 'Unable to save onboarding preferences.'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col justify-between p-4 sm:p-8 font-sans selection:bg-[var(--accent-primary)] selection:text-[var(--accent-primary-text)]">
      {/* =========================================================================
          TOP PROGRESS BAR & STEP COUNTER
      ========================================================================= */}
      <div className="max-w-2xl mx-auto w-full">
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-default)]">
          <Logo to="/" size="sm" subtitle="First-Time Setup" />

          <div className="flex items-center gap-3">
            <span className="text-xs text-[var(--text-secondary)] font-medium">
              Step <span className="text-[var(--text-primary)] font-bold">{currentStep}</span> of 5
            </span>
            <button
              type="button"
              onClick={handleRestart}
              className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1 transition-colors px-2 py-1 rounded-lg hover:bg-[var(--bg-surface)]"
              title="Reset onboarding form"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>

        {/* Progress Line */}
        <div className="mt-4 h-1.5 w-full bg-[var(--bg-surface)] rounded-full overflow-hidden">
          <div
            className="h-full bg-[var(--bg-cream)] transition-all duration-300"
            style={{ width: `${(currentStep / 5) * 100}%` }}
          />
        </div>
      </div>

      {/* =========================================================================
          MAIN ONBOARDING CARD CONTAINER
      ========================================================================= */}
      <div className="max-w-2xl mx-auto w-full my-auto py-8">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-default)] backdrop-blur-xl p-6 sm:p-8 rounded-2xl shadow-2xl relative">
          {/* STEP 1: WELCOME & CORE PROMISE */}
          {currentStep === 1 && (
            <div className="space-y-6 animate-in fade-in duration-150">
              <div className="text-center max-w-lg mx-auto">
                <Badge variant="emerald" size="sm" className="mb-3">Welcome to EUPRESIA</Badge>
                <h1 className="text-2xl sm:text-3xl font-black text-[var(--text-primary)] tracking-tight">
                  Build Better Habits. Master Your Semester.
                </h1>
                <p className="text-xs sm:text-sm text-[var(--text-primary)] font-semibold mt-2 uppercase tracking-wider">
                  Plan. Execute. Track. Compete. Improve.
                </p>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
                  EUPRESIA brings your assignments, daily habit rhythms, Pomodoro focus blocks, and performance analytics together in one cohesive workspace.
                </p>
              </div>

              {/* Four Pillars Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[var(--bg-cream)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                    <Flame className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-xs font-bold text-[var(--text-primary)]">Habit Rhythms</h2>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                      Build daily discipline, protect multi-day streaks, and avoid academic burnout.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                    <Target className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-xs font-bold text-[var(--text-primary)]">Coursework Planner</h2>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                      Prioritize semester deliverables and organize daily tasks by urgency and importance.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-xs font-bold text-[var(--text-primary)]">Focus Mode</h2>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                      Distraction-free Pomodoro study intervals with verified session logging.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-primary)] shrink-0">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-xs font-bold text-[var(--text-primary)]">Productivity Score</h2>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-relaxed">
                      Transparent formula (0.50H + 0.30T + 0.20F) measuring sustained daily execution.
                    </p>
                  </div>
                </div>
              </div>

              {/* Guest Onboarding Notice */}
              <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[11px] text-[var(--text-secondary)] flex items-center gap-2">
                <Info className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
                <span>
                  Preferences entered here are stored in this browser while exploring as a guest. Create an account to save your progress across devices.
                </span>
              </div>
            </div>
          )}

          {/* STEP 2: STUDENT PROFILE */}
          {currentStep === 2 && (
            <div className="space-y-5 animate-in fade-in duration-150">
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">Student Profile</h1>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                  Set up your academic identity for profile badges and peer rankings.
                </p>
              </div>

              <div className="space-y-4">
                {/* Display Name */}
                <div>
                  <label htmlFor="onb-name" className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                    Display Name <span className="text-[var(--text-primary)]">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="onb-name"
                      type="text"
                      value={profile.name}
                      onChange={(e) => {
                        setProfile({ ...profile, name: e.target.value })
                        if (errors.name) setErrors({ ...errors, name: null })
                      }}
                      placeholder="e.g. Alex Chen"
                      className={`w-full bg-[var(--bg-secondary)] border rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none transition-colors ${
                        errors.name
                          ? 'border-[var(--border-default)] focus:border-[var(--border-default)] ring-1 ring-rose-500/20'
                          : 'border-[var(--border-default)] focus:border-[var(--border-active)] focus:ring-2 focus:ring-[var(--accent-primary)]/20'
                      }`}
                    />
                  </div>
                  {errors.name && (
                    <p className="text-[11px] text-[var(--text-primary)] mt-1.5 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.name}</span>
                    </p>
                  )}
                </div>

                {/* Username */}
                <div>
                  <label htmlFor="onb-username" className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                    Student Username <span className="text-[var(--text-primary)]">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-xs font-mono select-none">
                      @
                    </span>
                    <input
                      id="onb-username"
                      type="text"
                      value={profile.username}
                      onChange={(e) => {
                        setProfile({ ...profile, username: e.target.value })
                        if (errors.username) setErrors({ ...errors, username: null })
                      }}
                      placeholder="alexchen_ai"
                      className={`w-full bg-[var(--bg-secondary)] border rounded-xl pl-8 pr-4 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] font-mono placeholder-[var(--text-muted)] focus:outline-none transition-colors ${
                        errors.username
                          ? 'border-[var(--border-default)] focus:border-[var(--border-default)] ring-1 ring-rose-500/20'
                          : 'border-[var(--border-default)] focus:border-[var(--border-active)] focus:ring-2 focus:ring-[var(--accent-primary)]/20'
                      }`}
                    />
                  </div>
                  {errors.username && (
                    <p className="text-[11px] text-[var(--text-primary)] mt-1.5 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.username}</span>
                    </p>
                  )}
                </div>

                {/* Institution (Optional) */}
                <div>
                  <label htmlFor="onb-institution" className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                    College / University <span className="text-[var(--text-muted)] font-normal lowercase">(optional)</span>
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="onb-institution"
                      type="text"
                      value={profile.institution}
                      onChange={(e) => setProfile({ ...profile, institution: e.target.value })}
                      placeholder="e.g. IIT Delhi"
                      className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-default)]"
                    />
                  </div>
                </div>

                {/* Degree & Academic Year (Optional) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="onb-degree" className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                      Course / Degree <span className="text-[var(--text-muted)] font-normal lowercase">(optional)</span>
                    </label>
                    <div className="relative">
                      <GraduationCap className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="onb-degree"
                        type="text"
                        value={profile.degree}
                        onChange={(e) => setProfile({ ...profile, degree: e.target.value })}
                        placeholder="e.g. Computer Science"
                        className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-default)]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="onb-year" className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                      Academic Year <span className="text-[var(--text-muted)] font-normal lowercase">(optional)</span>
                    </label>
                    <select
                      id="onb-year"
                      value={profile.academicYear}
                      onChange={(e) => setProfile({ ...profile, academicYear: e.target.value })}
                      className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-default)]"
                    >
                      {ACADEMIC_YEARS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: STUDY PREFERENCES */}
          {currentStep === 3 && (
            <div className="space-y-6 animate-in fade-in duration-150">
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">Study Preferences</h1>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                  Customize your focus blocks, daily targets, and weekly rhythm.
                </p>
              </div>

              {/* Focus Areas (Multiple Select) */}
              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-2">
                  Primary Focus Areas (Select multiple)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {FOCUS_AREAS.map((area) => {
                    const Icon = area.icon
                    const isSelected = preferences.focusAreas.includes(area.id)
                    return (
                      <div
                        key={area.id}
                        onClick={() => handleToggleFocusArea(area.id)}
                        className={`p-3 rounded-xl border cursor-pointer select-none transition-all flex items-center justify-between ${
                          isSelected
                            ? 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)]'
                            : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--border-default)]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`p-2 rounded-lg ${
                              isSelected ? 'bg-[var(--bg-cream)] text-[var(--text-primary)]' : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="text-xs font-bold block">{area.label}</span>
                            <span className="text-[10px] text-[var(--text-secondary)]">{area.desc}</span>
                          </div>
                        </div>
                        <div
                          className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                            isSelected ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-text)]' : 'border-[var(--border-default)]'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Preferred Focus Duration */}
              <div>
                <label className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-2">
                  Preferred Pomodoro Duration
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {FOCUS_DURATIONS.map((dur) => {
                    const isSelected = preferences.focusDuration === dur.value
                    return (
                      <button
                        key={dur.value}
                        type="button"
                        onClick={() => setPreferences({ ...preferences, focusDuration: dur.value })}
                        className={`p-3 rounded-xl border text-center transition-all ${
                          isSelected
                            ? 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)]'
                            : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-default)]'
                        }`}
                      >
                        <span className="text-base font-extrabold text-[var(--text-primary)] block">{dur.label}</span>
                        <span className="text-[10px] text-[var(--text-primary)] font-medium block mt-0.5">{dur.tag}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Daily Target & Week Start */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Daily Study Target */}
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                    Daily Study Target (Hours)
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {DAILY_TARGET_HOURS.map((hr) => {
                      const isSelected = preferences.dailyTargetHours === hr
                      return (
                        <button
                          key={hr}
                          type="button"
                          onClick={() => setPreferences({ ...preferences, dailyTargetHours: hr })}
                          className={`py-2 rounded-lg border text-center font-bold text-xs transition-all ${
                            isSelected
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] border-[var(--accent-primary)]'
                              : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--border-active)]'
                          }`}
                        >
                          {hr}h
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* First Day of Week */}
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                    First Day of Week
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Monday', 'Sunday'].map((day) => {
                      const isSelected = preferences.weekStartsOn === day
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => setPreferences({ ...preferences, weekStartsOn: day })}
                          className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-all ${
                            isSelected
                              ? 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)]'
                              : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--border-default)]'
                          }`}
                        >
                          {day}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: HABIT STARTER */}
          {currentStep === 4 && (
            <div className="space-y-5 animate-in fade-in duration-150">
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">Starter Habits</h1>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                  Choose suggested habits to anchor your daily routine. You can select none, some, or all.
                </p>
              </div>

              <div className="space-y-2.5">
                {STARTER_HABITS.map((habit) => {
                  const isSelected = selectedHabits.includes(habit.id)
                  return (
                    <div
                      key={habit.id}
                      onClick={() => handleToggleHabit(habit.id)}
                      className={`p-3.5 rounded-xl border cursor-pointer select-none transition-all flex items-center justify-between ${
                        isSelected
                          ? 'bg-[var(--bg-cream)] border-[var(--border-default)] text-[var(--text-primary)]'
                          : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--border-default)]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-[var(--bg-cream)] text-[var(--text-primary)] border border-[var(--border-default)]'
                              : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                          }`}
                        >
                          <Flame className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">{habit.title}</h2>
                            <Badge variant="default" size="sm">{habit.category}</Badge>
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{habit.desc}</p>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          isSelected ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-text)]' : 'border-[var(--border-default)]'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  )
                })}
              </div>

              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                <span className="font-semibold text-[var(--text-primary)]">Note: </span>
                Starter habits are recommendations for your workspace. You can customize target values, units, and weekday frequencies later in the Habits dashboard.
              </p>
            </div>
          )}

          {/* STEP 5: REVIEW & FINISH */}
          {currentStep === 5 && (
            <div className="space-y-6 animate-in fade-in duration-150">
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-[var(--text-primary)]">Review & Complete Setup</h1>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                  Confirm your student preferences. You can always modify them later in Settings.
                </p>
              </div>

              {/* Review Sections */}
              <div className="space-y-3.5 text-xs">
                {/* 1. Profile Summary */}
                <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                  <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2 mb-2.5">
                    <span className="font-bold text-[var(--text-primary)] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                      Student Profile
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentStep(2)}
                      className="text-xs text-[var(--text-primary)] hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[var(--text-primary)]">
                    <div>
                      <span className="text-[var(--text-muted)] text-[11px] block">Name</span>
                      <span className="font-semibold text-[var(--text-primary)]">{profile.name}</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] text-[11px] block">Username</span>
                      <span className="font-mono text-[var(--text-primary)] font-semibold">@{profile.username}</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] text-[11px] block">Institution</span>
                      <span>{profile.institution || 'Not specified'}</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] text-[11px] block">Degree & Year</span>
                      <span>{profile.degree || 'Not specified'} ({profile.academicYear})</span>
                    </div>
                  </div>
                </div>

                {/* 2. Study Preferences Summary */}
                <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                  <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2 mb-2.5">
                    <span className="font-bold text-[var(--text-primary)] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                      Study Rhythm
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentStep(3)}
                      className="text-xs text-[var(--text-primary)] hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[var(--text-primary)]">
                    <div>
                      <span className="text-[var(--text-muted)] text-[11px] block">Focus Areas</span>
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {preferences.focusAreas.map((fa) => (
                          <Badge key={fa} variant="default" size="sm" className="capitalize">
                            {fa}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] text-[11px] block">Focus Duration</span>
                      <span className="font-semibold text-[var(--text-primary)]">{preferences.focusDuration} minutes / session</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] text-[11px] block">Daily Target</span>
                      <span className="font-semibold text-[var(--text-primary)]">{preferences.dailyTargetHours} hours / day</span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] text-[11px] block">Week Starts On</span>
                      <span className="font-semibold text-[var(--text-primary)]">{preferences.weekStartsOn}</span>
                    </div>
                  </div>
                </div>

                {/* 3. Starter Habits Summary */}
                <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
                  <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2 mb-2.5">
                    <span className="font-bold text-[var(--text-primary)] uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                      Starter Habits ({selectedHabits.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentStep(4)}
                      className="text-xs text-[var(--text-primary)] hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                  {selectedHabits.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedHabits.map((hid) => {
                        const h = STARTER_HABITS.find((item) => item.id === hid)
                        return (
                          <span
                            key={hid}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-[11px] text-[var(--text-primary)]"
                          >
                            <Check className="w-3 h-3 text-[var(--text-primary)]" />
                            {h ? h.title : hid}
                          </span>
                        )
                      })}
                    </div>
                  ) : (
                    <span className="text-[var(--text-muted)] italic">No starter habits selected (you can create custom habits anytime).</span>
                  )}
                </div>
              </div>

              {submitError && (
                <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Completion Notice Banner */}
              {isFinished && (
                <div className="p-4 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] text-[var(--text-primary)] space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-[var(--text-primary)] shrink-0" />
                    <span className="font-bold text-sm">
                      {isAuthenticated ? 'Onboarding Saved to Your Account' : 'Setup Preview Complete'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                    {isAuthenticated
                      ? 'Your profile, focus preferences, and starter habits have been saved to your EUPRESIA workspace.'
                      : 'Your preferences are stored in this browser. Create a free account to save tasks, habits, and focus sessions permanently.'}
                  </p>
                  <div className="pt-2 flex items-center gap-3 flex-wrap">
                    {!isAuthenticated && (
                      <Link
                        to="/register"
                        className="text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-secondary)] hover:bg-[var(--bg-cream)] px-3 py-1.5 rounded-lg transition-colors"
                      >
                        Create Free Account
                      </Link>
                    )}
                    <Link
                      to="/overview"
                      className="text-xs font-bold text-[var(--accent-primary-text)] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] px-3 py-1.5 rounded-lg transition-colors"
                    >
                      {isAuthenticated ? 'Open Dashboard' : 'Explore Workspace'}
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================================
              NAVIGATION CONTROLS (BACK & CONTINUE)
          ========================================================================= */}
          <div className="flex items-center justify-between pt-6 border-t border-[var(--border-default)] mt-8">
            {currentStep > 1 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={ArrowLeft}
                onClick={handleBack}
              >
                Back
              </Button>
            ) : (
              <Link to="/" className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                Cancel
              </Link>
            )}

            {currentStep < 5 ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={ArrowRight}
                onClick={handleNext}
              >
                Continue
              </Button>
            ) : (
              !isFinished && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  icon={Check}
                  loading={isSaving}
                  onClick={handleCompleteOnboarding}
                >
                  Complete Onboarding
                </Button>
              )
            )}
          </div>
        </div>
      </div>

      {/* =========================================================================
          FOOTER BRANDING
      ========================================================================= */}
      <div className="max-w-2xl mx-auto w-full text-center text-xs text-[var(--text-muted)] pt-4">
        EUPRESIA &copy; 2026. Plan. Execute. Track. Compete. Improve.
      </div>
    </div>
  )
}

export default Onboarding
