import React from 'react'

/**
 * Card Component — Calm, Intentional Surface Container
 */
export const Card = ({
  children,
  className = '',
  hoverEffect = false,
  glow = false,
  ...props
}) => {
  return (
    <div
      style={{ boxShadow: 'var(--shadow-card)' }}
      className={`bg-[var(--bg-surface)] border rounded-2xl p-5 transition-colors duration-150 ${
        glow
          ? 'border-emerald-500/35'
          : 'border-[var(--border-default)]'
      } ${
        hoverEffect
          ? 'hover:border-[var(--border-active)] hover:bg-[var(--bg-hover)]/35 cursor-pointer'
          : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

export default Card
