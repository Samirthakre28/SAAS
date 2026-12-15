import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Sparkles,
  Flame,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Target,
  Clock,
  BarChart3,
  Users,
  Bot,
  Activity,
  Award,
  ChevronDown,
  Menu,
  X,
  Layers,
  Check,
  Sun,
  Moon,
  Monitor
} from 'lucide-react'
import { Badge } from '../components/ui/Badge.jsx'
import { useTheme } from '../hooks/useTheme.js'

const CURRENT_YEAR = new Date().getFullYear()

export const Landing = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState(0) // Default first FAQ open
  const { themeMode, setThemeMode } = useTheme()

  const navLinks = [
    { label: 'Features', href: '#features' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'Pricing', href: '#pricing' },
    { label: 'FAQ', href: '#faq' }
  ]

  const featureCards = [
    {
      title: 'Habit Tracking',
      desc: 'Build daily consistency with daily, weekday, or custom schedules. Track unbroken streaks with freeze safeguards.',
      icon: Flame,
      color: 'text-[var(--text-primary)]',
      bg: 'bg-[var(--bg-cream)] border-[var(--border-default)]'
    },
    {
      title: 'Daily Planner',
      desc: 'Organize coursework into priority quadrants (urgent, high, medium, low). Link daily tasks directly to semester goals.',
      icon: Target,
      color: 'text-[var(--text-primary)]',
      bg: 'bg-[var(--bg-secondary)] border-[var(--border-default)]'
    },
    {
      title: 'Focus Mode',
      desc: 'Distraction-free Pomodoro study timer (25m/50m/custom). Visual countdown, break reminders, and verified session logs.',
      icon: Clock,
      color: 'text-[var(--text-primary)]',
      bg: 'bg-[var(--bg-secondary)] border-[var(--border-default)]'
    },
    {
      title: 'Productivity Analytics',
      desc: 'Transparent multi-factor score: 0.50H + 0.30T + 0.20F. Discover performance trends and diagnose schedule bottlenecks.',
      icon: BarChart3,
      color: 'text-[var(--text-primary)]',
      bg: 'bg-[var(--bg-secondary)] border-[var(--border-default)]'
    },
    {
      title: 'Yearly Activity',
      desc: '365-day GitHub-style consistency heatmap. Track your annual study intensity and maintain unbroken semester momentum.',
      icon: Activity,
      color: 'text-[var(--text-primary)]',
      bg: 'bg-[var(--bg-secondary)] border-[var(--border-default)]'
    },
    {
      title: 'Achievements & XP',
      desc: 'Gamified student progression. Earn XP check-ins, advance level tiers, and unlock milestones across habits and focus blocks.',
      icon: Award,
      color: 'text-[var(--text-primary)]',
      bg: 'bg-[var(--bg-secondary)] border-[var(--border-default)]'
    },
    {
      title: 'Friends & Leaderboard',
      desc: 'Accountability through friendly peer rankings. Weekly podium standings, mutual study connections, and campus discovery.',
      icon: Users,
      color: 'text-[var(--text-primary)]',
      bg: 'bg-[var(--bg-secondary)] border-[var(--border-default)]'
    },
    {
      title: 'AI Coach',
      desc: 'Simulated routine pattern diagnostics. Identifies afternoon study fatigue and recommends evidence-based schedule tweaks.',
      icon: Bot,
      color: 'text-[var(--text-primary)]',
      bg: 'bg-[var(--bg-secondary)] border-[var(--border-default)]',
      isDemo: true
    }
  ]

  const steps = [
    {
      num: '01',
      title: 'Set Goals & Build Routines',
      desc: 'Define semester objectives and anchor daily habits—like algorithm practice or syllabus reading—to specific frequency days.',
      icon: Layers
    },
    {
      num: '02',
      title: 'Plan Tasks & Focus Sessions',
      desc: 'Prioritize daily deliverables, launch timed Pomodoro deep work blocks, and minimize distractions during study intervals.',
      icon: Clock
    },
    {
      num: '03',
      title: 'Review Progress & Compete',
      desc: 'Track your weighted productivity score, inspect your 365-day heatmap, and benchmark consistency on class leaderboards.',
      icon: BarChart3
    }
  ]

  const pricingPlans = [
    {
      name: 'Free Starter',
      price: '₹0',
      duration: 'forever',
      desc: 'Essential consistency tools for individual students building their first habits.',
      badge: 'Free Tier',
      highlight: false,
      features: [
        'Up to 5 active habits',
        'Basic daily task planner',
        'Standard 25m Pomodoro timer',
        '7-day streak history',
        'Local browser storage'
      ],
      ctaText: 'Start Free',
      ctaVariant: 'secondary'
    },
    {
      name: '1 Month',
      subtitle: 'Exam Sprint',
      price: '₹99',
      duration: '30 days',
      desc: 'Intensive 30-day exam preparation sprint with full analytics and rank access.',
      badge: 'Prepaid Pass',
      highlight: false,
      features: [
        'Unlimited habits & tasks',
        'Custom Pomodoro durations (15m–90m)',
        'Class leaderboards & peer podium',
        '30-day analytics & score breakdown',
        'No recurring auto-debit'
      ],
      ctaText: 'Choose 1 Month',
      ctaVariant: 'secondary'
    },
    {
      name: '3 Months',
      subtitle: 'Semester Pass',
      price: '₹249',
      duration: '90 days',
      desc: 'Complete semester coverage designed to sustain discipline through midterms and finals.',
      badge: 'Save 16%',
      highlight: false,
      features: [
        'All 1-Month features included',
        '90-day semester analytics trendline',
        'AI Routine Coach simulation audits',
        'JSON student data export',
        'One-time student payment'
      ],
      ctaText: 'Choose 3 Months',
      ctaVariant: 'secondary'
    },
    {
      name: '6 Months',
      subtitle: 'Academic Year',
      price: '₹449',
      duration: '180 days',
      desc: 'Long-term momentum pass for students dedicated to multi-semester excellence.',
      badge: 'Best Value • Save 25%',
      highlight: true,
      features: [
        'All 3-Month features included',
        'Full 365-day annual heatmap drill-down',
        'Priority AI coach recommendations',
        'Exclusive milestone trophies & XP perks',
        'Prepaid single charge, zero subscription'
      ],
      ctaText: 'Choose 6 Months',
      ctaVariant: 'primary'
    }
  ]

  const faqs = [
    {
      q: 'What is EUPRESIA?',
      a: 'EUPRESIA is an all-in-one productivity operating system engineered specifically for college students. It combines daily habit tracking, coursework planning, Pomodoro focus timers, 365-day heatmaps, and peer leaderboards into a unified, distraction-free interface.'
    },
    {
      q: 'Is EUPRESIA free to use?',
      a: 'Yes! The Free Starter plan is 100% free forever and includes up to 5 habits, basic task management, and personal daily streaks. If you need unlimited habits, custom Pomodoro analytics, AI audits, and campus leaderboards, you can upgrade to prepaid student passes starting at ₹99.'
    },
    {
      q: 'Can I track both habits and assignments?',
      a: 'Yes. EUPRESIA features distinct modules for recurring habits (daily or weekday schedules with streaks) and specific academic assignments (categorized by course, priority, due date, and estimated duration).'
    },
    {
      q: 'How does Focus Mode work?',
      a: 'Focus Mode provides a dedicated Pomodoro countdown timer with standard presets (25m, 50m) and custom intervals. Verified sessions automatically log your deep work minutes and contribute directly to your daily Productivity Score.'
    },
    {
      q: 'What does the Productivity Score measure?',
      a: 'The Productivity Score is a transparent 0–100 normalized score computed daily using the weighted academic formula: 0.50 × Habit Consistency + 0.30 × Task Completion + 0.20 × Focus Target. It rewards sustained daily execution rather than sporadic cramming.'
    },
    {
      q: 'Is the AI Coach connected to a real AI model?',
      a: 'Currently, the AI Coach is implemented as an on-device simulated demonstration powered by local deterministic rule templates and sample student telemetry. No external LLMs (such as OpenAI or Google Gemini) are connected, and no personal student notes or habits are transmitted over the network.'
    },
    {
      q: 'Can I use EUPRESIA on mobile?',
      a: 'Yes. EUPRESIA is fully responsive across mobile phones, tablets, and desktop displays with touch-friendly navigation, an adaptive slide-out drawer, and streamlined cards.'
    }
  ]

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col justify-between selection:bg-[var(--accent-primary)] selection:text-[var(--accent-primary-text)] font-sans">
      {/* =========================================================================
          1. NAVIGATION
      ========================================================================= */}
      <header className="border-b border-[var(--border-default)] sticky top-0 bg-[var(--bg-surface)]/90 backdrop-blur-md z-50">
        <div className="px-5 sm:px-8 py-3.5 flex items-center justify-between max-w-7xl mx-auto w-full">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="h-9 w-9 rounded-xl bg-[var(--bg-cream)] flex items-center justify-center shadow-lg shadow-sm group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5 text-[var(--text-secondary)]" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-extrabold text-lg tracking-tight text-[var(--text-primary)]">EUPRESIA</span>
              <span className="hidden sm:inline-block text-[10px] font-semibold text-[var(--text-primary)] border border-[var(--border-default)] px-1.5 py-0.5 rounded-md">
                v1.0 Demo
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-6">
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Desktop CTAs */}
          <div className="hidden sm:flex items-center gap-3">
            <div className="flex items-center p-0.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
              {[
                { id: 'light', icon: Sun, label: 'Light' },
                { id: 'dark', icon: Moon, label: 'Dark' },
                { id: 'system', icon: Monitor, label: 'Auto' }
              ].map((t) => {
                const Icon = t.icon
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-label={`${t.label} theme`}
                    onClick={() => setThemeMode(t.id)}
                    className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                      themeMode === t.id
                        ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                )
              })}
            </div>
            <Link
              to="/overview"
              className="text-xs font-semibold text-[var(--text-primary)] px-3 py-1.5 rounded-lg hover:bg-[var(--bg-secondary)] transition-colors"
            >
              Explore App
            </Link>
            <Link
              to="/login"
              className="text-xs font-semibold text-[var(--text-primary)] px-3 py-1.5 transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--accent-primary)] hover:opacity-90 text-[var(--accent-primary-text)] transition-all shadow-sm active:scale-95"
            >
              Get Started
            </Link>
          </div>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-default)] text-[var(--text-primary)] hover:text-[var(--text-primary)]"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Slide-down Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-[var(--border-default)] bg-[var(--bg-surface)] px-6 py-5 space-y-4 animate-in slide-in-from-top-2 duration-150">
            <nav className="flex flex-col space-y-3">
              {navLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--text-primary)] py-1"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="pt-4 border-t border-[var(--border-default)] flex flex-col gap-2.5">
              <Link
                to="/overview"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full text-center py-2.5 rounded-xl text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-default)]"
              >
                Explore Workspace
              </Link>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center py-2.5 rounded-xl text-xs font-semibold text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-default)]"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-center py-2.5 rounded-xl text-xs font-bold bg-[var(--accent-primary)] text-[var(--text-secondary)]"
                >
                  Get Started
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* =========================================================================
          2. HERO SECTION
      ========================================================================= */}
      <section className="relative pt-16 sm:pt-24 pb-16 px-4 overflow-hidden">
        <div className="max-w-5xl mx-auto text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--bg-cream)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs font-semibold uppercase tracking-wider mb-6">
            <Flame className="w-4 h-4 text-[var(--text-primary)]" />
            <span>Plan. Execute. Track. Compete. Improve.</span>
          </div>

          {/* Headline */}
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight text-[var(--text-primary)] leading-[1.15]">
            Build Better Habits.{' '}
            <span className="text-transparent bg-clip-text bg-[var(--bg-cream)]">
              Take Control of Your Student Life.
            </span>
          </h1>

          {/* Supporting Copy */}
          <p className="text-[var(--text-secondary)] text-sm sm:text-base md:text-lg mt-6 max-w-2xl mx-auto leading-relaxed">
            EUPRESIA is the unified operating system for ambitious college students. Stop juggling disconnected to-do lists, timer apps, and spreadsheets. Plan semester deliverables, execute deep focus sessions, protect daily habit streaks, and track real productivity in one place.
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mt-8 max-w-md mx-auto">
            <Link
              to="/register"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl text-sm font-bold bg-[var(--accent-primary)] hover:bg-[var(--accent-primary)] text-[var(--text-secondary)] transition-all shadow-xl shadow-sm group"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
            <a
              href="#features"
              className="w-full sm:w-auto inline-flex items-center justify-center px-7 py-3.5 rounded-xl text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--border-default)] transition-all"
            >
              Explore Features
            </a>
          </div>

          {/* Transparency Disclaimers */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-5 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[var(--text-primary)]" />
              <span>Free Starter tier available</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[var(--text-primary)]" />
              <span>Prepaid passes from ₹99 (No card traps)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[var(--text-primary)]" />
              <span>Frontend simulation demo</span>
            </div>
          </div>

          {/* CSS-Based Polished Dashboard Preview */}
          <div className="mt-14 max-w-4xl mx-auto p-2 sm:p-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] shadow-2xl relative">
            <div className="rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] p-4 sm:p-6 text-left">
              {/* Preview Window Header */}
              <div className="flex items-center justify-between pb-4 border-b border-[var(--border-default)] mb-5">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-[var(--bg-secondary)]" />
                  <span className="w-3 h-3 rounded-full bg-[var(--bg-secondary)]" />
                  <span className="w-3 h-3 rounded-full bg-[var(--bg-cream)]" />
                  <span className="text-xs text-[var(--text-secondary)] font-mono ml-2">student-os.workspace/alexchen</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="emerald" size="sm">Score: 84%</Badge>
                  <span className="text-[11px] text-[var(--text-secondary)] hidden sm:inline">Term Week 10</span>
                </div>
              </div>

              {/* Preview Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)]">
                  <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold">Habits Completed</span>
                  <p className="text-lg font-black text-[var(--text-primary)] mt-0.5">14 / 16 (88%)</p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)]">
                  <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold">Tasks Completed</span>
                  <p className="text-lg font-black text-[var(--text-primary)] mt-0.5">8 / 10 (80%)</p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)]">
                  <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold">Focus Logged</span>
                  <p className="text-lg font-black text-[var(--text-primary)] mt-0.5">20.4h (1,225m)</p>
                </div>
                <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)]">
                  <span className="text-[10px] text-[var(--text-secondary)] uppercase font-semibold">Active Streak</span>
                  <p className="text-lg font-black text-orange-400 mt-0.5">14 Days (DSA)</p>
                </div>
              </div>

              {/* Sample Habit & Task Bar */}
              <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-6 h-6 rounded-lg bg-[var(--bg-cream)] border border-[var(--border-default)] flex items-center justify-center text-[var(--text-primary)]">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">Morning LeetCode / DSA Practice</p>
                    <span className="text-[11px] text-[var(--text-secondary)]">Completed 08:30 AM • 45m deep focus</span>
                  </div>
                </div>
                <Badge variant="purple" size="sm">+10 XP Earned</Badge>
              </div>
            </div>

            {/* Preview Caption */}
            <p className="text-[11px] text-[var(--text-secondary)] mt-2 text-center">
              EUPRESIA Workspace preview • Rendered using sample student telemetry for visual representation
            </p>
          </div>
        </div>
      </section>

      {/* =========================================================================
          3. FEATURES SECTION
      ========================================================================= */}
      <section id="features" className="py-20 px-4 max-w-6xl mx-auto w-full border-t border-[var(--border-default)]">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <Badge variant="emerald" size="sm" className="mb-2">Core System Architecture</Badge>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Everything Ambitious Students Need to Excel
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-2">
            Each feature in EUPRESIA is intentionally designed to reinforce academic execution and sustained study discipline.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {featureCards.map((feat) => {
            const Icon = feat.icon
            return (
              <div
                key={feat.title}
                className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--border-default)] transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-10 h-10 rounded-xl ${feat.bg} flex items-center justify-center ${feat.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    {feat.isDemo && (
                      <Badge variant="purple" size="sm">Simulated Demo</Badge>
                    )}
                  </div>
                  <h3 className="font-bold text-[var(--text-primary)] text-base mb-1.5">{feat.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{feat.desc}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* =========================================================================
          4. HOW IT WORKS
      ========================================================================= */}
      <section id="how-it-works" className="py-20 px-4 max-w-6xl mx-auto w-full border-t border-[var(--border-default)]">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <Badge variant="default" size="sm" className="mb-2">Three-Step Methodology</Badge>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">
            How EUPRESIA Powers Your Academic Momentum
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-2">
            A continuous loop from morning routines to evening performance reviews.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((step) => {
            const Icon = step.icon
            return (
              <div
                key={step.num}
                className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] relative flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-black text-2xl font-mono text-[var(--text-primary)]">{step.num}</span>
                    <div className="w-8 h-8 rounded-lg bg-[var(--bg-secondary)] flex items-center justify-center text-[var(--text-primary)]">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="font-bold text-[var(--text-primary)] text-base mb-2">{step.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{step.desc}</p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* =========================================================================
          5. PRICING SECTION
      ========================================================================= */}
      <section id="pricing" className="py-20 px-4 max-w-6xl mx-auto w-full border-t border-[var(--border-default)]">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <Badge variant="emerald" size="sm" className="mb-2">Transparent Student Passes</Badge>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Honest, Pocket-Friendly Student Pricing
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-2">
            No recurring subscription auto-debit traps. Extend access whenever your academic term requires it.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {pricingPlans.map((plan) => (
            <div
              key={plan.name}
              className={`p-6 rounded-2xl flex flex-col justify-between relative ${
                plan.highlight
                  ? 'bg-[var(--bg-cream)] border-2 border-[var(--border-default)] shadow-xl shadow-sm'
                  : 'bg-[var(--bg-surface)] border border-[var(--border-default)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">{plan.name}</span>
                  <Badge variant={plan.highlight ? 'emerald' : 'default'} size="sm">
                    {plan.badge}
                  </Badge>
                </div>

                {plan.subtitle && (
                  <p className="text-[11px] font-semibold text-[var(--text-primary)]">{plan.subtitle}</p>
                )}

                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-black text-[var(--text-primary)]">{plan.price}</span>
                  <span className="text-xs text-[var(--text-secondary)]">/ {plan.duration}</span>
                </div>

                <p className="text-xs text-[var(--text-secondary)] mt-2 min-h-[32px]">{plan.desc}</p>

                <div className="my-5 border-t border-[var(--border-default)]" />

                <ul className="space-y-2 text-xs text-[var(--text-primary)]">
                  {plan.features.map((feat, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                to="/register"
                className={`mt-6 w-full py-2.5 px-4 text-center rounded-xl text-xs font-bold transition-all ${
                  plan.highlight
                    ? 'bg-[var(--accent-primary)] hover:bg-[var(--accent-primary)] text-[var(--text-secondary)] shadow-md shadow-sm'
                    : 'bg-[var(--bg-secondary)] hover:bg-[var(--bg-secondary)] text-[var(--text-primary)]'
                }`}
              >
                {plan.ctaText}
              </Link>
            </div>
          ))}
        </div>

        {/* Payment Policy Disclaimer */}
        <div className="mt-8 p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-center max-w-2xl mx-auto">
          <p className="text-[11px] text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">Payment Notice: </span>
            This frontend demo does not process real card transactions. Selecting a plan directs you to user registration.
          </p>
        </div>
      </section>

      {/* =========================================================================
          6. FAQ SECTION
      ========================================================================= */}
      <section id="faq" className="py-20 px-4 max-w-3xl mx-auto w-full border-t border-[var(--border-default)]">
        <div className="text-center mb-12">
          <Badge variant="default" size="sm" className="mb-2">Common Questions</Badge>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Honest answers regarding EUPRESIA capabilities and current demo status.
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx
            return (
              <div
                key={idx}
                className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full p-4 text-left flex items-center justify-between text-xs sm:text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--text-primary)] transition-colors gap-4"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[var(--text-secondary)] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180 text-[var(--text-primary)]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-xs text-[var(--text-primary)] leading-relaxed border-t border-[var(--border-default)] pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* =========================================================================
          7. FINAL CTA & FOOTER
      ========================================================================= */}
      <section className="py-16 px-4 border-t border-[var(--border-default)] bg-[var(--bg-cream)]">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-2xl sm:text-4xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Ready to Take Control of Your Semester?
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-3 max-w-lg mx-auto leading-relaxed">
            Join students building daily discipline, mastering assignments, and staying accountable with EUPRESIA.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-6">
            <Link
              to="/register"
              className="w-full sm:w-auto px-7 py-3 rounded-xl text-xs sm:text-sm font-bold bg-[var(--accent-primary)] hover:bg-[var(--accent-primary)] text-[var(--text-secondary)] transition-all shadow-lg shadow-sm"
            >
              Get Started Free
            </Link>
            <Link
              to="/overview"
              className="w-full sm:w-auto px-7 py-3 rounded-xl text-xs sm:text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--text-primary)] bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--border-default)] transition-all"
            >
              Explore Live Prototype
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--border-default)] py-8 px-6 bg-[var(--bg-secondary)]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center gap-2.5">
            <div className="h-6 w-6 rounded-lg bg-[var(--accent-primary)] flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
            </div>
            <span className="font-extrabold text-[var(--text-primary)] text-sm tracking-tight">EUPRESIA</span>
            <span className="text-[var(--text-secondary)]">— Plan. Execute. Track. Compete. Improve.</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#features" className="hover:text-[var(--text-primary)] transition-colors">Features</a>
            <a href="#how-it-works" className="hover:text-[var(--text-primary)] transition-colors">How It Works</a>
            <a href="#pricing" className="hover:text-[var(--text-primary)] transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-[var(--text-primary)] transition-colors">FAQ</a>
            <Link to="/login" className="hover:text-[var(--text-primary)] transition-colors">Sign In</Link>
            <Link to="/register" className="hover:text-[var(--text-primary)] transition-colors">Register</Link>
          </div>

          <div className="text-center md:text-right">
            &copy; {CURRENT_YEAR} EUPRESIA. Built for student academic momentum.
          </div>
        </div>
      </footer>
    </div>
  )
}

export default Landing
