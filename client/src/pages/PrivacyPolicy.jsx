import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'

export const PrivacyPolicy = () => {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] py-12 px-4 sm:px-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to EUPRESIA
          </Link>
          <span className="text-xs font-medium text-[var(--text-muted)]">Effective: December 2026</span>
        </div>

        <Card className="p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div className="h-10 w-10 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-[var(--accent-primary)]" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
                Privacy Policy
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                How EUPRESIA collects, protects, and lets you export or delete your data.
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h2 className="text-base font-bold text-[var(--text-primary)]">1. Data We Collect</h2>
            <p>
              EUPRESIA collects only the information needed to operate your productivity workspace: Google account identity details (verified email, stable Google account identifier, optional profile photo, username, and display name), optional academic details (institution, degree, academic year), timezone, habits, goals, tasks, focus sessions, and gamification records. EUPRESIA does not collect or store passwords or Google access tokens.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h2 className="text-base font-bold text-[var(--text-primary)]">2. Privacy by Default</h2>
            <p>
              Accounts default to private visibility. Friends and leaderboard participants never see your private habit titles, task notes, or detailed focus session labels. You can change profile visibility and leaderboard participation at any time in Settings.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h2 className="text-base font-bold text-[var(--text-primary)]">3. Data Export & Account Deletion</h2>
            <p>
              You can export your account data from Settings at any time. When you request permanent account deletion, your personal habits, goals, tasks, focus sessions, activity events, XP ledger, achievements, and friend connections are deleted immediately, and your account is scheduled for full erasure within 30 days.
            </p>
            <p>
              Where applicable, payment and subscription transaction records are retained solely for statutory tax, billing reconciliation, and legal compliance obligations.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h2 className="text-base font-bold text-[var(--text-primary)]">4. Contact</h2>
            <p>
              Questions about privacy or data deletion? Visit our{' '}
              <Link to="/support" className="font-semibold text-[var(--accent-primary)] hover:underline">
                Support page
              </Link>{' '}
              or contact{' '}
              <a href="mailto:support@eupresia.app" className="font-semibold text-[var(--accent-primary)] hover:underline">
                support@eupresia.app
              </a>.
            </p>
          </section>
        </Card>
      </div>
    </div>
  )
}

export default PrivacyPolicy
