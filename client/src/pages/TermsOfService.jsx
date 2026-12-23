import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, FileText } from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'

export const TermsOfService = () => {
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
              <FileText className="w-5 h-5 text-[var(--accent-primary)]" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
                Terms of Service
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                Rules, prepaid pass terms, and acceptable use for EUPRESIA.
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h2 className="text-base font-bold text-[var(--text-primary)]">1. Service Scope</h2>
            <p>
              EUPRESIA provides personal habit tracking, goal planning, daily task execution, focus timers, and progress analytics. EUPRESIA is a productivity workspace and does not provide medical, psychological, or academic-guarantee advice.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h2 className="text-base font-bold text-[var(--text-primary)]">2. Prepaid Passes & Billing</h2>
            <p>
              Paid passes (1 Month ₹99, 3 Months ₹249, 6 Months ₹449) are one-time prepaid access periods with no automatic recurring charges. Access expires at the end of the purchased duration and reverts to the Free Starter tier without deleting your existing records.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h2 className="text-base font-bold text-[var(--text-primary)]">3. Account Security & Acceptable Use</h2>
            <p>
              You are responsible for safeguarding access to the Google account linked to your EUPRESIA profile. Automated abuse, attempts to tamper with XP/payment payloads, or accessing another user&apos;s account data are strictly prohibited.
            </p>
          </section>

          <section className="space-y-2 text-sm text-[var(--text-secondary)] leading-relaxed">
            <h2 className="text-base font-bold text-[var(--text-primary)]">4. Support & Refunds</h2>
            <p>
              For billing inquiries, cancellation help, or account support, visit{' '}
              <Link to="/support" className="font-semibold text-[var(--accent-primary)] hover:underline">
                Support
              </Link>{' '}
              or email{' '}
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

export default TermsOfService
