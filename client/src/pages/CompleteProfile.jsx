import React, { useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, Loader2, User } from 'lucide-react'
import { Button } from '../components/ui/Button.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { getSafeRedirectPath } from '../utils/constants.js'

const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/

export const CompleteProfile = () => {
  const { user, isLoading, completeProfile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = getSafeRedirectPath(location.state?.from?.pathname, '/overview')

  const [displayName, setDisplayName] = useState(user?.displayName || user?.name || '')
  const [username, setUsername] = useState(user?.username || '')
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const hasPrefilledRef = useRef(Boolean(user?.displayName || user?.username))

  // Prefill once if user session hydrates asynchronously after a browser refresh
  useEffect(() => {
    if (!user || hasPrefilledRef.current) return
    setDisplayName((prev) => prev || user.displayName || user.name || '')
    setUsername((prev) => prev || user.username || '')
    hasPrefilledRef.current = true
  }, [user])

  if (!isLoading && user?.profileCompleted) {
    return <Navigate to={redirectTo} replace />
  }

  const validate = () => {
    const errs = {}
    const cleanName = displayName.trim()
    const cleanUsername = username.trim().toLowerCase()

    if (!cleanName) {
      errs.displayName = 'Display name is required.'
    } else if (cleanName.length < 2 || cleanName.length > 50) {
      errs.displayName = 'Display name must be between 2 and 50 characters.'
    }

    if (!cleanUsername) {
      errs.username = 'Username is required.'
    } else if (!USERNAME_REGEX.test(cleanUsername)) {
      errs.username = 'Use 3–24 lowercase letters, numbers, or underscores.'
    }

    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSubmitting) return

    setSubmitError('')
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }

    setErrors({})
    setIsSubmitting(true)
    try {
      await completeProfile({
        displayName: displayName.trim(),
        username: username.trim().toLowerCase()
      })
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setSubmitError(err.message || 'Unable to save your profile. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
          Complete your profile
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
          Choose how your name and unique handle appear across EUPRESIA.
        </p>
      </div>

      {submitError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--text-primary)]" />
          <p className="leading-relaxed text-[11px]">{submitError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="complete-display-name"
            className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
          >
            Display Name
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="complete-display-name"
              type="text"
              autoComplete="name"
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value)
                if (errors.displayName) setErrors((prev) => ({ ...prev, displayName: undefined }))
              }}
              placeholder="Your full name"
              className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl pl-9 pr-3 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:outline-none focus:border-[var(--border-active)]"
            />
          </div>
          {errors.displayName && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.displayName}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="complete-username"
            className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
          >
            Unique Username
          </label>
          <div className="relative">
            <span className="text-sm font-medium text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
              @
            </span>
            <input
              id="complete-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                if (errors.username) setErrors((prev) => ({ ...prev, username: undefined }))
              }}
              placeholder="your_username"
              maxLength={24}
              className="w-full bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-xl pl-8 pr-3 py-2.5 text-sm font-mono text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:outline-none focus:border-[var(--border-active)]"
            />
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] mt-1">
            3–24 lowercase letters, numbers, or underscores.
          </p>
          {errors.username && (
            <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{errors.username}</p>
          )}
        </div>

        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={isSubmitting}
          className="w-full justify-center gap-2 mt-2"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving profile...
            </>
          ) : (
            <>
              Continue to Dashboard
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </Button>
      </form>
    </div>
  )
}

export default CompleteProfile
