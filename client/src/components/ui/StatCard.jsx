import React from 'react'
import { Card } from './Card.jsx'

/**
 * StatCard Component — High-Density Metric Display
 * 
 * Features:
 * - Clear typographic hierarchy (label -> bold value -> subtle subtitle)
 * - Tabular figures via font-mono tabular-nums to prevent visual layout shifts
 * - Distinct change indicator badge
 * - Restrained icon background
 */
export const StatCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  iconColor = 'text-emerald-400',
  change,
  changeType = 'positive', // positive, neutral, negative
  className = ''
}) => {
  return (
    <Card className={`relative overflow-hidden p-4 sm:p-5 flex flex-col justify-between ${className}`}>
      <div>
        <div className="flex items-center justify-between text-[#94A3B8] mb-2.5">
          <span className="text-xs font-medium text-[#94A3B8] tracking-normal">{title}</span>
          {Icon && (
            <div className="p-1.5 rounded-lg bg-white/[0.04] border border-white/[0.06]">
              <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
            </div>
          )}
        </div>
        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F8FAFC] font-mono tabular-nums">
            {value}
          </span>
          {change && (
            <span
              className={`text-[11px] font-medium font-mono tabular-nums px-1.5 py-0.5 rounded-md border ${
                changeType === 'positive'
                  ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25'
                  : changeType === 'negative'
                  ? 'text-rose-400 bg-rose-500/10 border-rose-500/25'
                  : 'text-[#94A3B8] bg-white/[0.04] border-white/[0.08]'
              }`}
            >
              {change}
            </span>
          )}
        </div>
      </div>
      {subtitle && <p className="text-[11px] text-[#64748B] mt-2 leading-relaxed">{subtitle}</p>}
    </Card>
  )
}

export default StatCard
