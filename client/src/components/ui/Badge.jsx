import React from 'react'

/**
 * Badge Component — Warm Cream / Beige / Gold / Taupe Tags
 */
export const Badge = ({
  children,
  variant = 'default',
  size = 'md',
  className = ''
}) => {
  const variants = {
    default: 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-default)]',
    cream: 'bg-[var(--bg-cream)] text-[var(--text-primary)] border-[var(--border-default)]',
    gold: 'bg-[var(--decor-gold)]/45 text-[var(--text-primary)] border-[var(--decor-tan)]',
    brown: 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)] border-[var(--accent-primary)]',
    // Backward-compatible semantic keys mapped strictly to reference palette
    emerald: 'bg-[var(--bg-cream)] text-[var(--text-primary)] border-[var(--decor-gold)]',
    blue: 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border-[var(--border-default)]',
    amber: 'bg-[var(--decor-gold)]/45 text-[var(--text-primary)] border-[var(--decor-tan)]',
    rose: 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border-[var(--border-active)]',
    purple: 'bg-[var(--bg-cream)] text-[var(--text-primary)] border-[var(--border-default)]',
    cyan: 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-default)]',
    indigo: 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border-[var(--border-default)]'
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
