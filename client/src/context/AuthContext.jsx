import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { authApi, clearCsrfToken, getApiErrorMessage } from '../services/api.js'
import { isTransientAuthError } from '../utils/authError.js'

const clearTransientSessionData = () => {
  try {
    sessionStorage.removeItem('student_os_pending_action')
    sessionStorage.removeItem('eupresia_onboarding_draft')
    const keysToRemove = []
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i)
      if (k && k.startsWith('eupresia_onboarding_draft_')) {
        keysToRemove.push(k)
      }
    }
    for (const k of keysToRemove) {
      sessionStorage.removeItem(k)
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const userRef = useRef(null)

  useEffect(() => {
    userRef.current = user
  }, [user])

  const checkAuth = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await authApi.getSession()
      const currentUser = response.data?.data?.user || null
      setUser(response.data?.success && response.data?.data?.authenticated ? currentUser : null)
      return response.data?.success && response.data?.data?.authenticated ? currentUser : null
    } catch (error) {
      if (isTransientAuthError(error)) {
        return userRef.current
      }
      setUser(null)
      return null
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    const initAuth = async () => {
      try {
        const response = await authApi.getSession()
        if (!isMounted) return
        const currentUser = response.data?.data?.user || null
        setUser(response.data?.success && response.data?.data?.authenticated ? currentUser : null)
      } catch (error) {
        if (!isMounted) return
        if (!isTransientAuthError(error)) {
          setUser(null)
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    initAuth()

    return () => {
      isMounted = false
    }
  }, [])

  const googleSignIn = useCallback(async (idToken, mode = 'auto') => {
    try {
      // Clear any prior account's CSRF token and transient session drafts before switching identity
      clearCsrfToken()
      clearTransientSessionData()
      const response = await authApi.googleAuth(idToken, mode)
      const authedUser = response.data?.data?.user
      if (!response.data?.success || !authedUser) {
        throw new Error('Google sign-in did not return a valid user session.')
      }
      setUser(authedUser)
      return {
        user: authedUser,
        isNewUser: Boolean(response.data?.data?.isNewUser),
        needsProfileCompletion: Boolean(
          response.data?.data?.needsProfileCompletion ?? !authedUser.profileCompleted
        )
      }
    } catch (error) {
      const err = new Error(
        getApiErrorMessage(error, 'Unable to sign in with Google. Please try again.')
      )
      err.code = error.response?.data?.details || null
      err.status = error.response?.status || null
      throw err
    }
  }, [])

  const completeProfile = useCallback(async ({ displayName, username }) => {
    try {
      const response = await authApi.completeProfile({ displayName, username })
      const updatedUser = response.data?.data?.user
      if (!response.data?.success || !updatedUser) {
        throw new Error('Profile completion did not return an updated user profile.')
      }
      setUser(updatedUser)
      return updatedUser
    } catch (error) {
      throw new Error(
        getApiErrorMessage(error, 'Unable to complete your profile. Please try again.')
      )
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to sign out cleanly.'))
    } finally {
      clearCsrfToken()
      clearTransientSessionData()
      setUser(null)
    }
  }, [])

  const value = useMemo(
    () => ({
      user,
      setUser,
      isLoading,
      isAuthenticated: Boolean(user),
      needsProfileCompletion: Boolean(user && !user.profileCompleted),
      checkAuth,
      googleSignIn,
      completeProfile,
      logout
    }),
    [user, isLoading, checkAuth, googleSignIn, completeProfile, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export default AuthContext
