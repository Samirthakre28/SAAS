import React from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth.js'

/**
 * ProtectedRoute
 * Enforces session verification via AuthContext before allowing access to app routes.
 */
export const ProtectedRoute = ({ redirectPath = '/login' }) => {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#080B11] text-[#F8FAFC] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-emerald-500" />
        <p className="text-xs font-medium text-[#94A3B8]">Verifying Student OS session...</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to={redirectPath} state={{ from: location }} replace />
  }

  return <Outlet />
}

export default ProtectedRoute
