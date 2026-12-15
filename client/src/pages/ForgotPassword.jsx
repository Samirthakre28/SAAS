import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Mail, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react'
import { authApi, getApiErrorMessage } from '../services/api.js'
import { Button } from '../components/ui/Button.jsx'

export const ForgotPassword = () => {
  const [email, setEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [submittedMessage, setSubmittedMessage] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.')
      return
    }

    setIsSubmitting(true)
    setError('')
    try {
      const res = await authApi.forgotPassword(cleanEmail)
      setSubmittedMessage(
        res.data?.message ||
          'If an account with that email exists, password reset instructions have been prepared.'
      )
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to process password reset request.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
          Reset your password
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Enter your account email address to request a single-use password reset token.
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {submittedMessage ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] flex items-start gap-2.5 leading-relaxed">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
            <span>{submittedMessage}</span>
          </div>
          <Link
            to="/reset-password"
            className="block w-full text-center py-2.5 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] transition-colors"
          >
            Enter Reset Token
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="forgot-email"
              className="block text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="forgot-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-active)] focus:ring-2 focus:ring-[var(--accent-primary)]/20"
              />
            </div>
          </div>

          <Button type="submit" variant="primary" size="md" loading={isSubmitting} className="w-full">
            Request Password Reset
          </Button>
        </form>
      )}

      <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Sign In
        </Link>
      </div>
    </div>
  )
}

export default ForgotPassword
