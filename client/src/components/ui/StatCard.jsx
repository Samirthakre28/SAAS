import React from 'react'
import { Card } from './Card.jsx'

/**
 * StatCard Component — Health-Inspired Metric Display
 */
export const StatCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = 'text-[var(--accent-emerald)]',
  change,
  changeType = 'positive',
  className = ''
}) => {
  return (
    <Card className={`relative overflow-hidden p-4 sm:p-5 flex flex-col justify-between ${className}`}>
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-[var(--text-secondary)]">{title}</span>
          {Icon && (
            <div className="p-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)]">
              <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
            </div>
          )}
        </div>
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
            {value}
          </span>
          {change && (
            <span
              className={`text-[11px] font-medium tabular-nums px-1.5 py-0.5 rounded-md border ${
                changeType === 'positive'
                  ? 'text-[var(--accent-emerald)] bg-[var(--accent-emerald-soft)] border-emerald-500/25'
                  : changeType === 'negative'
                  ? 'text-[var(--accent-rose)] bg-[var(--accent-rose-soft)] border-rose-500/25'
                  : 'text-[var(--text-secondary)] bg-[var(--bg-secondary)] border-[var(--border-default)]'
              }`}
            >
              {change}
            </span>
          )}
        </div>
      </div>
      {subtitle && <p className="text-[11px] text-[var(--text-muted)] mt-2 leading-relaxed">{subtitle}</p>}
    </Card>
  )
}

export default StatCard
