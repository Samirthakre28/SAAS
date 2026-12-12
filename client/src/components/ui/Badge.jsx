import React from 'react'

/**
 * Badge Component — Status & Metadata Tag
 * 
 * Features:
 * - 6px radius (rounded-md)
 * - Restrained typography without loud uppercase shouting
 * - Neutral defaults for metadata with purposeful semantic accents
 */
export const Badge = ({
  children,
  variant = 'default',
  size = 'md',
  className = ''
}) => {
  const variants = {
    default: 'bg-white/[0.05] text-[#94A3B8] border-white/[0.08]',
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    blue: 'bg-blue-500/10 text-blue-400 border-blue-500/25',
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
    rose: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
    purple: 'bg-purple-500/10 text-purple-400 border-purple-500/25',
    cyan: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/25',
    indigo: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/25'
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
