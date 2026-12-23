import React from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth.js'

export const ProtectedRoute = ({ redirectPath = '/login', requireCompletedProfile = true }) => {
  const { user, isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-[var(--accent-primary)]" />
        <p className="text-xs font-medium text-[var(--text-secondary)]">Getting things ready...</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectPath} state={{ from: location }} replace />
  }

  if (
    requireCompletedProfile &&
    user &&
    !user.profileCompleted &&
    location.pathname !== '/complete-profile'
  ) {
    return <Navigate to="/complete-profile" state={{ from: location }} replace />
  }

  return <Outlet />
}

export default ProtectedRoute
