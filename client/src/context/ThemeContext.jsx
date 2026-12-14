import React, { createContext, useEffect, useState, useCallback } from 'react'

const THEME_STORAGE_KEY = 'student_os_theme'

const ThemeContext = createContext(null)

const getSystemPrefersDark = () => {
  if (typeof window === 'undefined' || !window.matchMedia) return true
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export const ThemeProvider = ({ children }) => {
  const [themeMode, setThemeModeState] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY)
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved
    } catch {
      // Ignore storage failures
    }
    return 'system'
  })

  const [systemPrefersDark, setSystemPrefersDark] = useState(() => getSystemPrefersDark())
  const resolvedTheme =
    themeMode === 'dark'
      ? 'dark'
      : themeMode === 'light'
      ? 'light'
      : systemPrefersDark
      ? 'dark'
      : 'light'

  const setThemeMode = useCallback((nextMode) => {
    const valid =
      nextMode === 'light' || nextMode === 'dark' || nextMode === 'system' ? nextMode : 'system'
    setThemeModeState(valid)
    try {
      localStorage.setItem(THEME_STORAGE_KEY, valid)
    } catch {
      // Ignore storage failures
    }
  }, [])

  useEffect(() => {
    const isDark = resolvedTheme === 'dark'
    document.documentElement.classList.toggle('dark', isDark)
    document.documentElement.dataset.theme = resolvedTheme
  }, [resolvedTheme])

  useEffect(() => {
    if (themeMode !== 'system' || !window.matchMedia) return undefined
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e) => setSystemPrefersDark(e.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [themeMode])

  return (
    <ThemeContext.Provider
      value={{
        themeMode,
        resolvedTheme,
        isDark: resolvedTheme === 'dark',
        setThemeMode
      }}
    >
      {children}
    </ThemeContext.Provider>
  )
}

export default ThemeContext
