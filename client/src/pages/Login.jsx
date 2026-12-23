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

  if (!isLoading && isAuthenticated) {
    const dest = user && !user.profileCompleted ? '/complete-profile' : redirectTo
    return <Navigate to={dest} replace />
  }

  const handleGoogleCredential = async (idToken) => {
    if (isGoogleSubmitting) return
    setAuthError('')
    setIsGoogleSubmitting(true)
    try {
      const result = await googleSignIn(idToken)
      const needsProfile =
        result?.needsProfileCompletion ||
        result?.isNewUser ||
        !result?.user?.profileCompleted
      navigate(needsProfile ? '/complete-profile' : redirectTo, {
        replace: true,
        state: needsProfile ? { from: location.state?.from } : undefined
      })
    } catch (err) {
      setAuthError(err.message || 'Unable to sign in with Google.')
    } finally {
      setIsGoogleSubmitting(false)
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
          Welcome to EUPRESIA
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
          Sign in or create your account securely with Google.
        </p>
      </div>

      {authError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-start gap-2.5 animate-in fade-in duration-150"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[var(--text-primary)]" />
          <div className="flex-1">
            <span className="font-bold block mb-0.5">Sign In Failed</span>
            <p className="leading-relaxed text-[11px] text-[var(--text-primary)]">{authError}</p>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <GoogleSignInButton
          onCredential={handleGoogleCredential}
          onError={(msg) => setAuthError(msg)}
          disabled={isGoogleSubmitting}
          isBusy={isGoogleSubmitting}
        />

        <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)]">
          <ShieldCheck className="w-4 h-4 text-[var(--text-secondary)] shrink-0 mt-0.5" />
          <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
            EUPRESIA uses Google-only authentication with encrypted HttpOnly session cookies. No passwords are stored.
          </p>
        </div>
      </div>

      <p className="text-[11px] text-[var(--text-secondary)] text-center mt-6 leading-relaxed">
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
