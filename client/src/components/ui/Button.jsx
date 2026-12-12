import React from 'react'

/**
 * Button Component — Interactive Control
 * 
 * Features:
 * - 8px radius (rounded-lg)
 * - Standardized control heights (~38-40px for md)
 * - Restrained shadows with crisp contrast
 * - Accessible focus rings and tactile active feedback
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
  const baseClasses = 'inline-flex items-center justify-center font-medium rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080B11] disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none select-none duration-150'

  const variants = {
    primary: 'bg-emerald-500 hover:bg-emerald-400 text-[#080B11] font-semibold border border-emerald-400/40 shadow-sm active:scale-[0.985]',
    secondary: 'bg-[#1A2130] hover:bg-[#222B3D] text-[#F8FAFC] border border-white/[0.10] active:scale-[0.985]',
    outline: 'border border-white/[0.12] hover:border-white/[0.24] hover:bg-white/[0.04] bg-transparent text-[#94A3B8] hover:text-[#F8FAFC] active:scale-[0.985]',
    ghost: 'bg-transparent hover:bg-white/[0.06] text-[#94A3B8] hover:text-[#F8FAFC] active:scale-[0.985]',
    danger: 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/25 active:scale-[0.985]',
    subtle: 'bg-[#0E121A] hover:bg-[#1A2130] text-[#94A3B8] hover:text-[#F8FAFC] border border-white/[0.07] active:scale-[0.985]'
  }

  const sizes = {
    xs: 'h-[28px] px-2.5 text-xs gap-1.5',
    sm: 'h-[32px] px-3 text-xs gap-1.5',
    md: 'h-[38px] px-4 text-sm gap-2',
    lg: 'h-[44px] px-5 text-base gap-2.5'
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
