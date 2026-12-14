import React from 'react'
import { Button } from './Button.jsx'

/**
 * EmptyState Component — Compact, Calm Fallback Panel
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
      className={`p-6 sm:p-8 text-center rounded-2xl border border-[var(--border-default)] bg-[var(--bg-surface)] ${className}`}
    >
      {Icon && (
        <div className="w-10 h-10 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] flex items-center justify-center mx-auto mb-3 text-[var(--accent-emerald)]">
          <Icon className="w-5 h-5" />
        </div>
      )}
      <h3 className="text-sm font-semibold text-[var(--text-primary)] tracking-tight">{title}</h3>
      <p className="text-xs text-[var(--text-secondary)] max-w-sm mx-auto mt-1 mb-4 leading-relaxed">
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
