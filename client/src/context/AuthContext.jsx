import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { authApi, getApiErrorMessage } from '../services/api.js'

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  const checkAuth = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await authApi.getMe()
      const currentUser = response.data?.data?.user || null
      setUser(response.data?.success ? currentUser : null)
      return currentUser
    } catch {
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
      } catch {
        if (!isMounted) return
        setUser(null)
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

  const register = useCallback(async ({ displayName, username, email, password }) => {
    try {
      const response = await authApi.register({ displayName, username, email, password })
      const registeredUser = response.data?.data?.user
      if (!response.data?.success || !registeredUser) {
        throw new Error('Registration did not return a valid user session.')
      }
      setUser(registeredUser)
      return registeredUser
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Unable to create account. Please try again.'))
    }
  }, [])

  const login = useCallback(async ({ email, password }) => {
    try {
      const response = await authApi.login({ email, password })
      const loggedInUser = response.data?.data?.user
      if (!response.data?.success || !loggedInUser) {
        throw new Error('Authentication did not return a valid user session.')
      }
      setUser(loggedInUser)
      return loggedInUser
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Invalid email or password.'))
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
    checkAuth,
    register,
    login,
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
