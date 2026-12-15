import React from 'react'

/**
 * Card Component — Soft Modular Ivory Panel (#F8F5EF)
 */
export const Card = ({
  children,
  className = '',
  hoverEffect = false,
  glow = false,
  cream = false,
  ...props
}) => {
  return (
    <div
      style={{ boxShadow: 'var(--shadow-card)' }}
      className={`${
        cream ? 'bg-[var(--bg-cream)]' : 'bg-[var(--bg-surface)]'
      } border rounded-3xl p-5 sm:p-6 transition-all duration-150 ${
        glow ? 'border-[var(--border-active)]' : 'border-[var(--border-default)]'
      } ${
        hoverEffect
          ? 'hover:border-[var(--border-active)] hover:bg-[var(--bg-secondary)]/70 cursor-pointer'
          : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

export default Card
