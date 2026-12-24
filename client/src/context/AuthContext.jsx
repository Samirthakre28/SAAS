import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { authApi, getApiErrorMessage } from '../services/api.js'
import { isTransientAuthError } from '../utils/authError.js'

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
      const response = await authApi.getMe()
      const currentUser = response.data?.data?.user || null
      setUser(response.data?.success ? currentUser : null)
      return response.data?.success ? currentUser : null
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
        const response = await authApi.getMe()
        if (!isMounted) return
        const currentUser = response.data?.data?.user || null
        setUser(response.data?.success ? currentUser : null)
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

  const googleSignIn = useCallback(async (idToken) => {
    try {
      const response = await authApi.googleAuth(idToken)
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
      throw new Error(
        getApiErrorMessage(error, 'Unable to sign in with Google. Please try again.')
      )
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
      setUser(null)
    } catch (error) {
      setUser(null)
      throw new Error(getApiErrorMessage(error, 'Failed to sign out cleanly.'))
    }
  }, [])

  const value = {
    user,
    setUser,
    isLoading,
    isAuthenticated: Boolean(user),
    needsProfileCompletion: Boolean(user && !user.profileCompleted),
    checkAuth,
    googleSignIn,
    completeProfile,
    logout
  }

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
