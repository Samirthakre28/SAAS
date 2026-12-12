import React from 'react'
import { BarChart3, TrendingUp } from 'lucide-react'

export const Analytics = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Habit Analytics</h1>
          <p className="text-sm text-slate-400">Deep-dive into adherence, weekly retention, and drop-off risks.</p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 text-xs font-semibold">
          <TrendingUp className="w-4 h-4" />
          <span>Top 10% Consistency</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-center py-12">
          <BarChart3 className="w-8 h-8 text-emerald-400 mx-auto mb-2 opacity-80" />
          <h3 className="font-semibold text-white text-sm">Weekly Adherence Chart</h3>
          <p className="text-xs text-slate-500 mt-1">Recharts visualization will render completion percentage per day.</p>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-center py-12">
          <BarChart3 className="w-8 h-8 text-teal-400 mx-auto mb-2 opacity-80" />
          <h3 className="font-semibold text-white text-sm">Category Breakdown</h3>
          <p className="text-xs text-slate-500 mt-1">Distribution across Health, Focus, Mindset, and Fitness.</p>
        </div>
      </div>
    </div>
  )
}

export default Analytics
