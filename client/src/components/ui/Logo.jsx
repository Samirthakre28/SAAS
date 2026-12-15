import React from 'react'
import { Link } from 'react-router-dom'
import logoLight from '../logo/eupresia-wordmark.png'
import logoDark from '../logo/eupresia-wordmark-dark.png'

const SIZE_CLASSES = {
  sm: 'h-7 w-auto max-w-full',
  md: 'h-8 sm:h-9 w-auto max-w-full',
  lg: 'h-12 sm:h-14 w-auto max-w-full'
}

/**
 * Reusable EUPRESIA brand logo component blended directly into navbar/sidebar/auth headers.
 */
export const Logo = ({
  to = '/',
  size = 'md',
  layout = 'horizontal',
  subtitle = '',
  onClick,
  className = ''
}) => {
  const isVertical = layout === 'vertical'
  const imgSize = SIZE_CLASSES[size] || SIZE_CLASSES.md
  const baseImgClass = `${imgSize} object-contain shrink-0 select-none transition-transform duration-150 group-hover:scale-[1.02]`

  const content = (
    <div
      className={`inline-flex max-w-full ${
        isVertical ? 'flex-col items-center text-center gap-1.5' : 'items-center gap-2.5'
      } group ${className}`}
    >
      <img
        src={logoLight}
        alt="EUPRESIA — Plan. Execute. Grow."
        className={`${baseImgClass} block dark:hidden`}
      />
      <img
        src={logoDark}
        alt="EUPRESIA — Plan. Execute. Grow."
        className={`${baseImgClass} hidden dark:block`}
      />

      {subtitle && (
        <span className="hidden sm:inline text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] leading-none border-l border-[var(--border-default)] pl-2.5 shrink-0">
          {subtitle}
        </span>
      )}
    </div>
  )

  if (!to) {
    return content
  }

  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label="EUPRESIA home"
      className="inline-flex items-center shrink-0 max-w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--border-active)] rounded-xl"
    >
      {content}
    </Link>
  )
}

export default Logo
