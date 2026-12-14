import React from 'react'

/**
 * ProgressBar Component — Minimal Linear Progress Indicator
 */
export const ProgressBar = ({
  value = 0,
  max = 100,
  color = 'bg-[#10B981]',
  height = 'h-1.5',
  showLabel = false,
  label = '',
  className = ''
}) => {
  const safeMax = max > 0 ? max : 100
  const percentage = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)))

  return (
    <div className={`w-full ${className}`}>
      {showLabel && (
        <div className="flex justify-between items-center text-[11px] text-[var(--text-secondary)] mb-1.5 font-medium">
          <span>{label}</span>
          <span className="text-[var(--text-primary)] font-semibold tabular-nums">{percentage}%</span>
        </div>
      )}
      <div className={`w-full bg-[var(--bg-secondary)] rounded-full overflow-hidden ${height}`}>
        <div
          className={`${color} h-full rounded-full transition-all duration-300 ease-out`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

export default ProgressBar
