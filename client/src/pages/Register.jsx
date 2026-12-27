import React, { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react'
import { GoogleSignInButton } from '../components/GoogleSignInButton.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { getSafeRedirectPath } from '../utils/constants.js'

const SIGNUP_STEPS = [
  'Verify your identity with Google',
  'Choose your display name and unique username',
  'Start tracking habits, tasks, focus sessions, and goals'
]

export const Register = () => {
  const { user, googleSignIn, isAuthenticated, isLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = getSafeRedirectPath(location.state?.from?.pathname, '/overview')

  const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false)
  const [authError, setAuthError] = useState('')
  const [errorCode, setErrorCode] = useState(null)

  if (!isLoading && isAuthenticated) {
    const dest = user && !user.profileCompleted ? '/complete-profile' : redirectTo
    return <Navigate to={dest} replace />
  }

  const handleGoogleCredential = async (idToken) => {
    if (isGoogleSubmitting) return
    setAuthError('')
    setErrorCode(null)
    setIsGoogleSubmitting(true)
    try {
      await googleSignIn(idToken, 'signup')
      navigate('/complete-profile', {
        replace: true,
        state: { from: location.state?.from }
      })
    } catch (err) {
      setErrorCode(err.code || null)
      setAuthError(err.message || 'Unable to create your account with Google.')
    } finally {
      setIsGoogleSubmitting(false)
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
          Create your account
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
          Get started with EUPRESIA using your Google account.
        </p>
      </div>

      {authError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-start gap-2.5 animate-in fade-in duration-150"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--text-primary)]" />
          <div className="flex-1 space-y-1.5">
            <span className="font-bold block">Sign Up Failed</span>
            <p className="leading-relaxed text-[11px] text-[var(--text-primary)]">{authError}</p>
            {errorCode === 'ACCOUNT_ALREADY_EXISTS' && (
              <Link
                to="/login"
                state={{ from: location.state?.from }}
                className="inline-block text-[11px] font-semibold underline text-[var(--accent-primary)] hover:opacity-80"
              >
                Log in to your existing account →
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div className="p-3.5 rounded-xl bg-[var(--bg-cream)] border border-[var(--border-default)] space-y-2">
          {SIGNUP_STEPS.map((step) => (
            <div key={step} className="flex items-start gap-2 text-[11px] text-[var(--text-primary)]">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--accent-primary)]" />
              <span>{step}</span>
            </div>
          ))}
        </div>

        <GoogleSignInButton
          text="signup_with"
          onCredential={handleGoogleCredential}
          onError={(msg) => {
            setErrorCode(null)
            setAuthError(msg)
          }}
          disabled={isGoogleSubmitting}
          isBusy={isGoogleSubmitting}
        />

        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
          <ShieldCheck className="w-4 h-4 text-[var(--text-secondary)] shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
            Every account has isolated personal data backed by a unique username and verified Google identity.
          </p>
        </div>
      </div>

      <p className="text-xs text-[var(--text-secondary)] text-center mt-6">
        Already have an account?{' '}
        <Link
          to="/login"
          state={{ from: location.state?.from }}
          className="font-semibold text-[var(--text-primary)] underline hover:opacity-80"
        >
          Log in
        </Link>
      </p>

      <p className="text-[11px] text-[var(--text-secondary)] text-center mt-4 leading-relaxed">
        By creating an account, you agree to our{' '}
        <Link to="/terms" className="underline hover:text-[var(--text-primary)]">
          Terms of Service
        </Link>{' '}
        and{' '}
        <Link to="/privacy" className="underline hover:text-[var(--text-primary)]">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  )
}

export default Register
