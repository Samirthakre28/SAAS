import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, LifeBuoy, Mail, CheckCircle2 } from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'

export const Support = () => {
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [prepared, setPrepared] = useState(false)

  const handlePrepareEmail = (e) => {
    e.preventDefault()
    const cleanSubject = encodeURIComponent(subject.trim() || 'EUPRESIA Support Request')
    const cleanBody = encodeURIComponent(message.trim())
    window.location.href = `mailto:support@eupresia.app?subject=${cleanSubject}&body=${cleanBody}`
    setPrepared(true)
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] py-12 px-4 sm:px-8">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to EUPRESIA
          </Link>
          <div className="flex items-center gap-4 text-xs">
            <Link to="/privacy" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              Privacy
            </Link>
            <Link to="/terms" className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              Terms
            </Link>
          </div>
        </div>

        <Card className="p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] pb-4">
            <div className="h-10 w-10 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] flex items-center justify-center">
              <LifeBuoy className="w-5 h-5 text-[var(--accent-primary)]" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
                Support & Contact
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                Need help with your account, billing, or data export? Reach us directly.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5 text-xs text-[var(--text-primary)]">
              <Mail className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <span>Direct support email:</span>
              <a href="mailto:support@eupresia.app" className="font-bold text-[var(--accent-primary)] hover:underline">
                support@eupresia.app
              </a>
            </div>
          </div>

          {prepared && (
            <div className="p-3.5 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <span>Your email client has been opened with your support message pre-filled.</span>
            </div>
          )}

          <form onSubmit={handlePrepareEmail} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                Topic
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Account access, billing inquiry, or bug report"
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-active)]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider mb-1.5">
                Message
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe what happened or how we can help..."
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-active)]"
              />
            </div>

            <Button type="submit" variant="primary" size="md" icon={Mail}>
              Open Email to Support
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}

export default Support
