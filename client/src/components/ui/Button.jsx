import React from 'react'

/**
 * Button Component — Apple-Inspired Tactile Control
 */
export const Button = ({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  icon: Icon,
  disabled = false,
  type = 'button',
  onClick,
  ...props
}) => {
  const baseClasses =
    'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none select-none cursor-pointer'

  const variants = {
    primary:
      'bg-[#10B981] hover:bg-[#059669] text-white font-semibold shadow-sm active:scale-[0.985]',
    blue:
      'bg-[var(--accent-blue)] hover:opacity-90 text-white font-semibold shadow-sm active:scale-[0.985]',
    secondary:
      'bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-default)] active:scale-[0.985]',
    outline:
      'border border-[var(--border-default)] hover:border-[var(--border-active)] hover:bg-[var(--bg-secondary)]/60 bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-[0.985]',
    ghost:
      'bg-transparent hover:bg-[var(--bg-secondary)]/70 text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-[0.985]',
    danger:
      'bg-[var(--accent-rose-soft)] hover:opacity-90 text-[var(--accent-rose)] border border-rose-500/25 active:scale-[0.985]',
    subtle:
      'bg-[var(--bg-secondary)]/70 hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] active:scale-[0.985]'
  }

  const sizes = {
    xs: 'h-7 px-2.5 text-xs gap-1.5 rounded-lg',
    sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
    md: 'h-9 px-4 text-sm gap-2',
    lg: 'h-11 px-5 text-base gap-2.5'
  }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={`${baseClasses} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {Icon && (
        <Icon
          className={`shrink-0 ${
            size === 'xs' ? 'w-3 h-3' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'
          }`}
        />
      )}
      {children}
    </button>
  )
}

export default Button
