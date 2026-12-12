import React from 'react'
import { CheckCircle2, Circle, Flame, Plus } from 'lucide-react'

export const Today = () => {
  return (
    <div className="space-y-6">
      {/* Daily Progress Header */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs uppercase tracking-wider text-emerald-400 font-bold">Today</span>
          <h1 className="text-2xl font-bold text-white tracking-tight">Your Daily Execution</h1>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all shadow-md shadow-emerald-500/20"
        >
          <Plus className="w-4 h-4" />
          <span>New Habit</span>
        </button>
      </div>

      {/* Habits Checklist Placeholder */}
      <div className="space-y-2.5">
        {[
          { id: 1, title: 'Morning Deep Work (45m)', streak: 12, completed: true },
          { id: 2, title: 'Drink 2.5L Water', streak: 8, completed: true },
          { id: 3, title: 'Exercise / Gym Session', streak: 4, completed: false },
          { id: 4, title: 'Read 10 Pages', streak: 19, completed: false }
        ].map((habit) => (
          <div
            key={habit.id}
            className={`p-4 rounded-xl border flex items-center justify-between transition-all ${
              habit.completed
                ? 'bg-slate-900/40 border-slate-800 text-slate-400'
                : 'bg-slate-900 border-slate-800 text-white shadow-sm'
            }`}
          >
            <div className="flex items-center gap-3">
              <button type="button" className="text-emerald-400 hover:text-emerald-300 transition-colors">
                {habit.completed ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                ) : (
                  <Circle className="w-6 h-6 text-slate-600 hover:text-emerald-400" />
                )}
              </button>
              <div>
                <p className={`text-sm font-semibold ${habit.completed ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                  {habit.title}
                </p>
                <div className="flex items-center gap-1 text-[11px] text-orange-400 mt-0.5">
                  <Flame className="w-3.5 h-3.5" />
                  <span>{habit.streak} day streak</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default Today
