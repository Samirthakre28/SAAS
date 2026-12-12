import React from 'react'

/**
 * ProgressBar Component — Minimal Linear Progress Indicator
 * 
 * Features:
 * - Refined thin track (h-1.5 default)
 * - High-contrast subtle track background
 * - Tabular numerical figures for percentage values
 * - Smooth transition curve
 */
export const ProgressBar = ({
  value = 0,
  max = 100,
  color = 'bg-emerald-500',
  height = 'h-1.5',
  showLabel = false,
  label = '',
  className = ''
}) => {
  const percentage = Math.min(100, Math.max(0, Math.round((value / max) * 100)))

  return (
    <div className={`w-full ${className}`}>
      {showLabel && (
        <div className="flex justify-between items-center text-[11px] text-[#94A3B8] mb-1.5 font-medium">
          <span>{label}</span>
          <span className="text-[#F8FAFC] font-semibold font-mono tabular-nums">{percentage}%</span>
        </div>
      )}
      <div className={`w-full bg-white/[0.08] rounded-full overflow-hidden ${height}`}>
        <div
          className={`${color} ${height} rounded-full transition-all duration-500 ease-out`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

export default ProgressBar
