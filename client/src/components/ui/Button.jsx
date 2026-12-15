import React from 'react'

/**
 * Button Component — Rounded Beige / Taupe UI Kit Control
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
    'inline-flex items-center justify-center font-medium rounded-full transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-active)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-surface)] disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none select-none cursor-pointer'

  const variants = {
    primary:
      'bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-text)] font-semibold shadow-sm active:scale-[0.985]',
    cream:
      'bg-[var(--bg-cream)] hover:bg-[var(--decor-tan)] text-[var(--text-primary)] font-semibold border border-[var(--border-default)] active:scale-[0.985]',
    secondary:
      'bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-default)] active:scale-[0.985]',
    outline:
      'border border-[var(--border-default)] hover:border-[var(--border-active)] hover:bg-[var(--bg-secondary)]/70 bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-[0.985]',
    ghost:
      'bg-transparent hover:bg-[var(--bg-secondary)]/80 text-[var(--text-secondary)] hover:text-[var(--text-primary)] active:scale-[0.985]',
    danger:
      'bg-[var(--bg-secondary)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border-active)] font-semibold active:scale-[0.985]',
    subtle:
      'bg-[var(--bg-secondary)]/70 hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] active:scale-[0.985]'
  }

  const sizes = {
    xs: 'h-7 px-3 text-xs gap-1.5',
    sm: 'h-8 px-3.5 text-xs gap-1.5',
    md: 'h-9 px-4 text-sm gap-2',
    lg: 'h-11 px-6 text-base gap-2.5'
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
