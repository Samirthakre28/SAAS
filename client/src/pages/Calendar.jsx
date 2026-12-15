import React from 'react'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react'

export const Calendar = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">Consistency Calendar</h1>
          <p className="text-sm text-[var(--text-secondary)]">Review monthly consistency, streak milestones, and missed days.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="p-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button className="p-2 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-6 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-default)] text-center py-16">
        <CalendarIcon className="w-10 h-10 text-[var(--text-primary)] mx-auto mb-3 opacity-80" />
        <h3 className="font-semibold text-[var(--text-secondary)]">Interactive Calendar Grid</h3>
        <p className="text-xs text-[var(--text-secondary)] max-w-sm mx-auto mt-1">
          GitHub-style consistency heatmap and date-specific completions view.
        </p>
      </div>
    </div>
  )
}

export default Calendar
