import React from 'react'
import { Link, Outlet } from 'react-router-dom'
import { Sparkles, Sun, Moon, Monitor } from 'lucide-react'
import { useTheme } from '../hooks/useTheme.js'

export const AuthLayout = () => {
  const { themeMode, setThemeMode } = useTheme()

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col justify-center items-center px-4 py-12 relative">
      {/* Top-Right Theme Toggle */}
      <div className="fixed top-4 right-4 flex items-center p-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] shadow-sm z-20">
        {[
          { id: 'light', icon: Sun, label: 'Light theme' },
          { id: 'dark', icon: Moon, label: 'Dark theme' },
          { id: 'system', icon: Monitor, label: 'System theme' }
        ].map((item) => {
          const Icon = item.icon
          const active = themeMode === item.id
          return (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              onClick={() => setThemeMode(item.id)}
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--bg-cream)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          )
        })}
      </div>

      <div className="w-full max-w-md z-10">
        <div className="flex flex-col items-center mb-7">
          <Link to="/" className="flex items-center gap-2.5 mb-2 group">
            <div className="h-9 w-9 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-default)] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5 text-[var(--accent-primary)]" />
            </div>
            <span className="font-bold text-2xl tracking-tight text-[var(--text-primary)]">
              EUPRESIA
            </span>
          </Link>
          <p className="text-[var(--text-secondary)] text-sm">
            Calm. Focused. Intentional.
          </p>
        </div>

        <div
          style={{ boxShadow: 'var(--shadow-shell)' }}
          className="bg-[var(--bg-surface)] border border-[var(--border-default)] p-6 sm:p-8 rounded-3xl text-[var(--text-primary)]"
        >
          <Outlet />
        </div>
      </div>
    </div>
  )
}

export default AuthLayout
