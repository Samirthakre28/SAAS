import React, { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  AlertCircle,
  Loader2,
  ShieldCheck
} from 'lucide-react'
import { Button } from '../components/ui/Button.jsx'
import { useAuth } from '../hooks/useAuth.js'

export const Register = () => {
  const { register, isAuthenticated, isLoading } = useAuth()
  const navigate = useNavigate()

  const [formData, setFormData] = useState({
    name: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: ''
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [authError, setAuthError] = useState('')

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/overview" replace />
  }

  const validate = () => {
    const errs = {}
    const trimmedName = formData.name.trim()
    const trimmedUsername = formData.username.trim()
    const trimmedEmail = formData.email.trim()

    // Name validation
    if (!trimmedName) {
      errs.name = 'Full name is required.'
    } else if (trimmedName.length < 2) {
      errs.name = 'Full name must be at least 2 characters.'
    }

    // Username validation: 3-24 characters, letters, numbers, underscore
    if (!trimmedUsername) {
      errs.username = 'Student username is required.'
    } else if (!/^[a-zA-Z0-9_]{3,24}$/.test(trimmedUsername)) {
      errs.username = 'Username must be 3–24 characters (letters, numbers, underscore).'
    }

    // Email validation
    if (!trimmedEmail) {
      errs.email = 'Email address is required.'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errs.email = 'Please enter a valid academic or personal email address.'
    }

    // Password validation: minimum 8 characters
    if (!formData.password) {
      errs.password = 'Password is required.'
    } else if (formData.password.length < 8) {
      errs.password = 'Password must be at least 8 characters long.'
    }

    // Confirm password validation
    if (!formData.confirmPassword) {
      errs.confirmPassword = 'Please confirm your password.'
    } else if (formData.confirmPassword !== formData.password) {
      errs.confirmPassword = 'Passwords do not match.'
    }

    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (isSubmitting) return

    setAuthError('')

    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }

    setErrors({})
    setIsSubmitting(true)

    try {
      await register({
        displayName: formData.name.trim(),
        username: formData.username.trim().toLowerCase(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password
      })
      navigate('/overview', { replace: true })
    } catch (err) {
      setAuthError(err.message || 'Unable to create account. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: null }))
    }
  }

  return (
    <div>
      {/* Title & Subtitle */}
      <div className="mb-6">
        <h1 className="text-xl sm:text-2xl font-black text-[var(--text-primary)] tracking-tight">
          Create your account
        </h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
          Join Student OS to build unbreakable academic consistency.
        </p>
      </div>

      {/* Registration Error Banner */}
      {authError && (
        <div
          role="alert"
          className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5 animate-in fade-in duration-150"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <div className="flex-1">
            <span className="font-bold block mb-0.5">Registration Failed</span>
            <p className="leading-relaxed text-[11px] text-rose-200/90">{authError}</p>
          </div>
        </div>
      )}

      {/* Registration Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        {/* Full Name */}
        <div>
          <label
            htmlFor="register-name"
            className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5"
          >
            Full Name
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="register-name"
              name="name"
              type="text"
              autoComplete="name"
              value={formData.name}
              disabled={isSubmitting}
              onChange={(e) => handleChange('name', e.target.value)}
              placeholder="Alex Chen"
              className={`w-full bg-[var(--bg-secondary)] border rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none transition-colors ${
                errors.name
                  ? 'border-rose-500/80 focus:border-rose-500 ring-1 ring-rose-500/20'
                  : 'border-[var(--border-default)] focus:border-emerald-500 ring-emerald-500/20'
              }`}
            />
          </div>
          {errors.name && (
            <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.name}</span>
            </p>
          )}
        </div>

        {/* Username */}
        <div>
          <label
            htmlFor="register-username"
            className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5"
          >
            Student Username
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] text-xs font-mono select-none">
              @
            </span>
            <input
              id="register-username"
              name="username"
              type="text"
              autoComplete="username"
              value={formData.username}
              disabled={isSubmitting}
              onChange={(e) => handleChange('username', e.target.value)}
              placeholder="alexchen_ai"
              className={`w-full bg-[var(--bg-secondary)] border rounded-xl pl-8 pr-4 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] font-mono placeholder-[var(--text-muted)] focus:outline-none transition-colors ${
                errors.username
                  ? 'border-rose-500/80 focus:border-rose-500 ring-1 ring-rose-500/20'
                  : 'border-[var(--border-default)] focus:border-emerald-500 ring-emerald-500/20'
              }`}
            />
          </div>
          {errors.username && (
            <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.username}</span>
            </p>
          )}
        </div>

        {/* Email */}
        <div>
          <label
            htmlFor="register-email"
            className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              value={formData.email}
              disabled={isSubmitting}
              onChange={(e) => handleChange('email', e.target.value)}
              placeholder="alex@university.edu"
              className={`w-full bg-[var(--bg-secondary)] border rounded-xl pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none transition-colors ${
                errors.email
                  ? 'border-rose-500/80 focus:border-rose-500 ring-1 ring-rose-500/20'
                  : 'border-[var(--border-default)] focus:border-emerald-500 ring-emerald-500/20'
              }`}
            />
          </div>
          {errors.email && (
            <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.email}</span>
            </p>
          )}
        </div>

        {/* Password */}
        <div>
          <label
            htmlFor="register-password"
            className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5"
          >
            Password (Min 8 characters)
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={formData.password}
              disabled={isSubmitting}
              onChange={(e) => handleChange('password', e.target.value)}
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
            <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.password}</span>
            </p>
          )}
        </div>

        {/* Confirm Password */}
        <div>
          <label
            htmlFor="register-confirm-password"
            className="block text-xs font-semibold text-[var(--text-primary)] uppercase tracking-wider mb-1.5"
          >
            Confirm Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="register-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={formData.confirmPassword}
              disabled={isSubmitting}
              onChange={(e) => handleChange('confirmPassword', e.target.value)}
              placeholder="••••••••"
              className={`w-full bg-[var(--bg-secondary)] border rounded-xl pl-10 pr-10 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none transition-colors ${
                errors.confirmPassword
                  ? 'border-rose-500/80 focus:border-rose-500 ring-1 ring-rose-500/20'
                  : 'border-[var(--border-default)] focus:border-emerald-500 ring-emerald-500/20'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1"
              aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
            >
              {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-[11px] text-rose-400 mt-1 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{errors.confirmPassword}</span>
            </p>
          )}
        </div>

        {/* Security / Tier notice */}
        <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center gap-2.5 text-xs text-[var(--text-secondary)]">
          <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>Includes free access to core habits and daily planner.</span>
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
              <span>Creating Account...</span>
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <span>Create Account</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          )}
        </Button>
      </form>

      {/* Switch to Login */}
      <div className="mt-6 pt-5 border-t border-[var(--border-default)] text-center text-xs text-[var(--text-secondary)]">
        Already have an account?{' '}
        <Link to="/login" className="text-emerald-400 font-semibold hover:underline">
          Sign In
        </Link>
      </div>
    </div>
  )
}

export default Register
