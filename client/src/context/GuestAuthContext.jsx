import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.js'

const PENDING_ACTION_KEY = 'student_os_pending_action'

const GuestAuthContext = createContext(null)

const readStoredPendingAction = () => {
  try {
    const raw = sessionStorage.getItem(PENDING_ACTION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed.type !== 'string') return null
    // Expire pending UI intents after 30 minutes
    if (parsed.timestamp && Date.now() - parsed.timestamp > 30 * 60 * 1000) {
      sessionStorage.removeItem(PENDING_ACTION_KEY)
      return null
    }
    return parsed
  } catch {
    return null
  }
}

export const GuestAuthProvider = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false)
  const [pendingAction, setPendingAction] = useState(() => readStoredPendingAction())

  const savePendingAction = useCallback((action) => {
    const record = {
      type: action.type,
      route: action.route || '/',
      label: action.label || 'continue',
      payload: action.payload || null,
      timestamp: Date.now()
    }
    setPendingAction(record)
    try {
      sessionStorage.setItem(PENDING_ACTION_KEY, JSON.stringify(record))
    } catch {
      // Ignore sessionStorage restrictions
    }
    return record
  }, [])

  const clearPendingAction = useCallback(() => {
    setPendingAction(null)
    try {
      sessionStorage.removeItem(PENDING_ACTION_KEY)
    } catch {
      // Ignore
    }
  }, [])

  const closeLoginModal = useCallback(() => {
    setIsLoginModalOpen(false)
  }, [])

  const openLoginPrompt = useCallback(
    (action = null) => {
      if (action?.type) {
        savePendingAction({
          ...action,
          route: action.route || location.pathname
        })
      }
      setIsLoginModalOpen(true)
    },
    [location.pathname, savePendingAction]
  )

  /**
   * Executes `onAuthenticated()` immediately when signed in;
   * otherwise stores `action` and opens LoginRequiredModal.
   */
  const requireAuthOrPrompt = useCallback(
    (action, onAuthenticated) => {
      if (isLoading) return false
      if (isAuthenticated) {
        if (typeof onAuthenticated === 'function') {
          onAuthenticated()
        }
        return true
      }
      openLoginPrompt(action)
      return false
    },
    [isAuthenticated, isLoading, openLoginPrompt]
  )

  /**
   * Consumes and clears a pending UI action once the user is authenticated.
   */
  const consumePendingAction = useCallback(
    (expectedType) => {
      if (!isAuthenticated || !pendingAction) return null
      if (expectedType && pendingAction.type !== expectedType) return null
      const matched = pendingAction
      clearPendingAction()
      return matched
    },
    [isAuthenticated, pendingAction, clearPendingAction]
  )

  // Close login prompt automatically if session becomes authenticated
  useEffect(() => {
    if (isAuthenticated && isLoginModalOpen) {
      setIsLoginModalOpen(false)
    }
  }, [isAuthenticated, isLoginModalOpen])

  const value = useMemo(
    () => ({
      isLoginModalOpen,
      pendingAction,
      openLoginPrompt,
      closeLoginModal,
      requireAuthOrPrompt,
      consumePendingAction,
      clearPendingAction
    }),
    [
      isLoginModalOpen,
      pendingAction,
      openLoginPrompt,
      closeLoginModal,
      requireAuthOrPrompt,
      consumePendingAction,
      clearPendingAction
    ]
  )

  return <GuestAuthContext.Provider value={value}>{children}</GuestAuthContext.Provider>
}

export default GuestAuthContext
