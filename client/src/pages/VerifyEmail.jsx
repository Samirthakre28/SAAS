import React, { useState, useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { KeyRound, CheckCircle2, AlertCircle, Loader2, ArrowLeft } from 'lucide-react'
import { authApi, getApiErrorMessage } from '../services/api.js'
import { useAuth } from '../hooks/useAuth.js'
import { Button } from '../components/ui/Button.jsx'

export const VerifyEmail = () => {
  const [searchParams] = useSearchParams()
  const { checkAuth } = useAuth()
  const initialToken = searchParams.get('token') || ''
  const [token, setToken] = useState(initialToken)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [verified, setVerified] = useState(false)

  useEffect(() => {
    if (!initialToken) return
    let cancelled = false
    setIsSubmitting(true)
    authApi
      .verifyEmail(initialToken)
      .then(async () => {
        if (cancelled) return
        setVerified(true)
        await checkAuth().catch(() => {})
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Verification link is invalid or expired.'))
        }
      })
      .finally(() => {
        if (!cancelled) setIsSubmitting(false)
      })
    return () => {
      cancelled = true
    }
  }, [initialToken, checkAuth])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!token.trim()) {
      setError('Verification token is required.')
      return
    }
    setIsSubmitting(true)
    setError('')
    try {
      await authApi.verifyEmail(token.trim())
      setVerified(true)
      await checkAuth().catch(() => {})
    } catch (err) {
      setError(getApiErrorMessage(err, 'Verification token is invalid or expired.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
          Verify your email
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Confirm your email address using the single-use verification token.
        </p>
      </div>

      {isSubmitting && !verified && (
        <div className="mb-4 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-secondary)] flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--accent-primary)]" />
          <span>Verifying your email...</span>
        </div>
      )}

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {verified ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] flex items-start gap-2.5 leading-relaxed">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
            <span>Your email address has been verified.</span>
          </div>
          <Link
            to="/overview"
            className="block w-full text-center py-2.5 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] transition-colors"
          >
            Go to Workspace
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="verify-token"
              className="block text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5"
            >
              Verification Token
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="verify-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste verification token"
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[var(--text-primary)] font-mono placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-active)] focus:ring-2 focus:ring-[var(--accent-primary)]/20"
              />
            </div>
          </div>

          <Button type="submit" variant="primary" size="md" loading={isSubmitting} className="w-full">
            Verify Email
          </Button>
        </form>
      )}

      <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] text-center">
        <Link
          to="/settings"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Settings
        </Link>
      </div>
    </div>
  )
}

export default VerifyEmail
