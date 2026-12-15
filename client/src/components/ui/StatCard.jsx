import React from 'react'
import { Card } from './Card.jsx'

export const StatCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = 'text-[var(--text-secondary)]',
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
            <div className="p-1.5 rounded-lg bg-[var(--bg-cream)] border border-[var(--border-subtle)]">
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
                  ? 'text-[var(--text-primary)] bg-[var(--bg-cream)] border-[var(--decor-gold)]'
                  : changeType === 'negative'
                  ? 'text-[var(--text-primary)] bg-[var(--bg-secondary)] border-[var(--border-active)]'
                  : 'text-[var(--text-secondary)] bg-[var(--bg-secondary)] border-[var(--border-default)]'
              }`}
            >
              {change}
            </span>
          )}
        </div>
      </div>
      {subtitle && <p className="text-[11px] text-[var(--text-secondary)] mt-2 leading-relaxed">{subtitle}</p>}
    </Card>
  )
}

export default StatCard
