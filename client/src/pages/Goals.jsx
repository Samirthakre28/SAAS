import React from 'react'
import { Target, Plus } from 'lucide-react'

export const Goals = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Milestone Goals</h1>
          <p className="text-sm text-slate-400">Tie daily habits to high-level 6-month objectives.</p>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all shadow-md shadow-emerald-500/20"
        >
          <Plus className="w-4 h-4" />
          <span>New Goal</span>
        </button>
      </div>

      <div className="space-y-3">
        {[
          { title: 'Complete 100 Days of Focused Deep Work', progress: '38%', target: '100 sessions' },
          { title: 'Consistent Gym Routine: 48 workouts in 90 days', progress: '52%', target: '48 workouts' }
        ].map((goal, idx) => (
          <div key={idx} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-400" />
                <h3 className="font-semibold text-white text-sm">{goal.title}</h3>
              </div>
              <span className="text-xs font-bold text-emerald-400">{goal.progress}</span>
            </div>
            <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
              <div
                className="bg-emerald-500 h-2 rounded-full"
                style={{ width: goal.progress }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default Goals
