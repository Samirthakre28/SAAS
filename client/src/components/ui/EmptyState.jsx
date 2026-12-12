import React from 'react'
import { Button } from './Button.jsx'

/**
 * EmptyState Component — Compact Fallback State
 * 
 * Features:
 * - Replaces oversized dashed boxes with a clean, subtle panel
 * - High-density 12px radius container with hairline border
 * - Centered icon badge and focused typography
 * - Preserves optional call-to-action button
 */
export const EmptyState = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  className = ''
}) => {
  return (
    <div
      className={`p-6 sm:p-8 text-center rounded-xl border border-white/[0.07] bg-[#0E121A]/70 ${className}`}
    >
      {Icon && (
        <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto mb-3 text-emerald-400">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-[#F8FAFC] tracking-tight">{title}</h3>
      <p className="text-xs text-[#94A3B8] max-w-sm mx-auto mt-1 mb-4 leading-relaxed">
        {description}
      </p>
      {actionLabel && (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  )
}

export default EmptyState
