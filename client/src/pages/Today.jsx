import React from 'react'
import { CheckCircle2, Circle, Flame, Plus } from 'lucide-react'

export const Today = () => {
  return (
    <div className="space-y-6">
      {/* Daily Progress Header */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs uppercase tracking-wider text-[var(--text-primary)] font-bold">Today</span>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">Your Daily Execution</h1>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--accent-primary)] hover:opacity-90 text-[var(--accent-primary-text)] transition-all shadow-sm"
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
                ? 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-secondary)]'
                : 'bg-[var(--bg-secondary)] border-[var(--border-default)] text-[var(--text-primary)] shadow-sm'
            }`}
          >
            <div className="flex items-center gap-3">
              <button type="button" className="text-[var(--text-primary)] hover:text-[var(--text-primary)] transition-colors">
                {habit.completed ? (
                  <CheckCircle2 className="w-6 h-6 text-[var(--text-primary)]" />
                ) : (
                  <Circle className="w-6 h-6 text-[var(--text-secondary)] hover:text-[var(--text-primary)]" />
                )}
              </button>
              <div>
                <p className={`text-sm font-semibold ${habit.completed ? 'line-through text-[var(--text-secondary)]' : 'text-[var(--text-secondary)]'}`}>
                  {habit.title}
                </p>
                <div className="flex items-center gap-1 text-[11px] text-[var(--accent-primary)] mt-0.5">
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
