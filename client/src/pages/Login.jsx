import React, { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ShieldCheck } from 'lucide-react'
import { GoogleSignInButton } from '../components/GoogleSignInButton.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { getSafeRedirectPath } from '../utils/constants.js'

export const Login = () => {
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
      const result = await googleSignIn(idToken, 'login')
      const needsProfile =
        result?.needsProfileCompletion || !result?.user?.profileCompleted
      navigate(needsProfile ? '/complete-profile' : redirectTo, {
        replace: true,
        state: needsProfile ? { from: location.state?.from } : undefined
      })
    } catch (err) {
      setErrorCode(err.code || null)
      setAuthError(err.message || 'Unable to sign in with Google.')
    } finally {
      setIsGoogleSubmitting(false)
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
          Welcome back
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
          Log in to your existing EUPRESIA account with Google.
        </p>
      </div>

      {authError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-start gap-2.5 animate-in fade-in duration-150"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--text-primary)]" />
          <div className="flex-1 space-y-1.5">
            <span className="font-bold block">Sign In Failed</span>
            <p className="leading-relaxed text-[11px] text-[var(--text-primary)]">{authError}</p>
            {errorCode === 'ACCOUNT_NOT_FOUND' && (
              <Link
                to="/register"
                state={{ from: location.state?.from }}
                className="inline-block text-[11px] font-semibold underline text-[var(--accent-primary)] hover:opacity-80"
              >
                Create a new account on Sign Up →
              </Link>
            )}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <GoogleSignInButton
          text="signin_with"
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
            Google-only authentication with encrypted HttpOnly session cookies. No passwords are stored.
          </p>
        </div>
      </div>

      <p className="text-xs text-[var(--text-secondary)] text-center mt-6">
        Don&apos;t have an account?{' '}
        <Link
          to="/register"
          state={{ from: location.state?.from }}
          className="font-semibold text-[var(--text-primary)] underline hover:opacity-80"
        >
          Sign up
        </Link>
      </p>

      <p className="text-[11px] text-[var(--text-secondary)] text-center mt-4 leading-relaxed">
        By continuing, you agree to our{' '}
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

export default Login
