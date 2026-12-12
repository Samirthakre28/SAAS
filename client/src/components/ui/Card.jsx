import React from 'react'

/**
 * Card Component — Core Surface Container
 * 
 * Adheres to the Obsidian + Academic Emerald visual system:
 * - Primary surface: #131823
 * - Subtle border: rgba(255, 255, 255, 0.08)
 * - Corner radius: 12px (rounded-xl)
 * - Controlled hover states without loud neon glows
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
      className={`bg-[#131823] border border-white/[0.08] rounded-xl p-5 transition-colors ${
        hoverEffect ? 'hover:border-white/[0.16] hover:bg-[#161D2B] duration-200 cursor-default' : ''
      } ${
        glow ? 'border-emerald-500/30 bg-gradient-to-b from-[#161F2E] to-[#131823]' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

export default Card
