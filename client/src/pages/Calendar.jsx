import React from 'react'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react'

export const Calendar = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Consistency Calendar</h1>
          <p className="text-sm text-slate-400">Review monthly consistency, streak milestones, and missed days.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-center py-16">
        <CalendarIcon className="w-10 h-10 text-emerald-400 mx-auto mb-3 opacity-80" />
        <h3 className="font-semibold text-slate-200">Interactive Calendar Grid</h3>
        <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
          GitHub-style consistency heatmap and date-specific completions view.
        </p>
      </div>
    </div>
  )
}

export default Calendar
