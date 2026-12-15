import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { KeyRound, Lock, Eye, EyeOff, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react'
import { authApi, getApiErrorMessage } from '../services/api.js'
import { Button } from '../components/ui/Button.jsx'

export const ResetPassword = () => {
  const [searchParams] = useSearchParams()
  const [token, setToken] = useState(searchParams.get('token') || '')
  const [newPassword, setNewPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!token.trim()) {
      setError('Reset token is required.')
      return
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.')
      return
    }

    setIsSubmitting(true)
    setError('')
    try {
      const res = await authApi.resetPassword({
        token: token.trim(),
        newPassword
      })
      setSuccessMessage(res.data?.message || 'Your password has been reset.')
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to reset password.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-[var(--text-primary)] tracking-tight">
          Choose a new password
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mt-1">
          Paste your single-use reset token and set a new password (minimum 8 characters).
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMessage ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] text-xs text-[var(--text-primary)] flex items-start gap-2.5 leading-relaxed">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
            <span>{successMessage}</span>
          </div>
          <Link
            to="/login"
            className="block w-full text-center py-2.5 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] transition-colors"
          >
            Continue to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="reset-token"
              className="block text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5"
            >
              Reset Token
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reset-token"
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste reset token"
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[var(--text-primary)] font-mono placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-active)] focus:ring-2 focus:ring-[var(--accent-primary)]/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="reset-password"
              className="block text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider mb-1.5"
            >
              New Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="reset-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl pl-10 pr-10 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--border-active)] focus:ring-2 focus:ring-[var(--accent-primary)]/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <Button type="submit" variant="primary" size="md" loading={isSubmitting} className="w-full">
            Update Password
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

export default ResetPassword
