import React, { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Lock, Mail, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '../components/ui/Button.jsx'
import { useAuth } from '../hooks/useAuth.js'

export const Login = () => {
  const { login, isAuthenticated, isLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = location.state?.from?.pathname || '/overview'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [authError, setAuthError] = useState('')
  const [showForgotNotice, setShowForgotNotice] = useState(false)

  if (!isLoading && isAuthenticated) {
    return <Navigate to={redirectTo} replace />
  }

  const validate = () => {
    const errs = {}
    const trimmedEmail = email.trim()

    if (!trimmedEmail) {
      errs.email = 'Email address is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errs.email = 'Please enter a valid email address.'
    }

    if (!password) {
      errs.password = 'Password is required.'
    }

    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSubmitting) return

    setAuthError('')
    setShowForgotNotice(false)

    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }

    setErrors({})
    setIsSubmitting(true)

    try {
      await login({ email: email.trim(), password })
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setAuthError(err.message || 'Unable to sign in. Please check your credentials.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div>
      {/* Page Title & Subtitle */}
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] tracking-tight">
          Welcome back
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
          Sign in to your Student OS account to resume your consistency rhythm.
        </p>
      </div>

      {/* Authentication Error Banner */}
      {authError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in duration-150"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <div className="flex-1">
            <span className="font-bold block mb-0.5">Sign In Failed</span>
            <p className="leading-relaxed text-[11px] text-rose-200/90">{authError}</p>
          </div>
        </div>
      )}

      {/* Forgot Password Notice */}
      {showForgotNotice && (
        <div className="mb-5 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed">
              Password recovery is disabled in this demonstration environment. Live password reset emails will be enabled when the auth service is wired.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForgotNotice(false)}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {/* Login Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Email Field */}
        <div>
          <label
            htmlFor="login-email"
            className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              disabled={isSubmitting}
              onChange={(e) => {
                setEmail(e.target.value)
                if (errors.email) {
                  setErrors({ ...errors, email: null })
                }
              }}
              placeholder="alex@university.edu"
              className={`w-full bg-[var(--bg-secondary)] border rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none transition-colors ${
                errors.email
                  ? 'border-rose-500/80 focus:border-rose-500 ring-1 ring-rose-500/20'
                  : 'border-[var(--border-default)] focus:border-emerald-500 ring-emerald-500/20'
              }`}
            />
          </div>
          {errors.email && (
            <p className="text-[11px] text-rose-400 mt-1.5 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.email}</span>
            </p>
          )}
        </div>

        {/* Password Field */}
        <div>
          <div className="flex justify-between items-center mb-1.5">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => setShowForgotNotice(true)}
              className="text-xs text-emerald-400 hover:underline"
            >
              Forgot Password?
            </button>
          </div>
          <div className="relative">
            <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              disabled={isSubmitting}
              onChange={(e) => {
                setPassword(e.target.value)
                if (errors.password) {
                  setErrors({ ...errors, password: null })
                }
              }}
              placeholder="••••••••"
              className={`w-full bg-[var(--bg-secondary)] border rounded-xl pl-10 pr-10 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none transition-colors ${
                errors.password
                  ? 'border-rose-500/80 focus:border-rose-500 ring-1 ring-rose-500/20'
                  : 'border-[var(--border-default)] focus:border-emerald-500 ring-emerald-500/20'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {errors.password && (
            <p className="text-[11px] text-rose-400 mt-1.5 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.password}</span>
            </p>
          )}
        </div>

        {/* Submit Button */}
        <Button
          type="submit"
          variant="primary"
          disabled={isSubmitting}
          className="w-full py-2.5 mt-2"
        >
          {isSubmitting ? (
            <span className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
              <span>Verifying Credentials...</span>
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <span>Sign In</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          )}
        </Button>
      </form>

      {/* Switch to Register */}
      <div className="mt-6 pt-5 border-t border-[var(--border-default)] text-center text-xs text-[var(--text-secondary)]">
        Don&apos;t have an account?{' '}
        <Link to="/register" className="text-emerald-400 font-semibold hover:underline">
          Create an account
        </Link>
      </div>
    </div>
  )
}

export default Login
