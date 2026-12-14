import React from 'react'

/**
 * Badge Component — Restrained Status & Metadata Tag
 */
export const Badge = ({
  children,
  variant = 'default',
  size = 'md',
  className = ''
}) => {
  const variants = {
    default: 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-default)]',
    emerald: 'bg-[var(--accent-emerald-soft)] text-[var(--accent-emerald)] border-emerald-500/25',
    blue: 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)] border-blue-500/25',
    amber: 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] border-amber-500/25',
    rose: 'bg-[var(--accent-rose-soft)] text-[var(--accent-rose)] border-rose-500/25',
    purple: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/25',
    cyan: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/25',
    indigo: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/25'
  }

  const sizes = {
    sm: 'text-[10px] px-2 py-0.5',
    md: 'text-[11px] px-2.5 py-0.5'
  }

  return (
    <span
      className={`inline-flex items-center gap-1 font-medium rounded-md border transition-colors ${
        variants[variant] || variants.default
      } ${sizes[size] || sizes.md} ${className}`}
    >
      {children}
    </span>
  )
}

export default Badge
