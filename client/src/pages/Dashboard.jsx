import React from 'react'
import { Flame, CheckCircle2, TrendingUp, Calendar, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export const Dashboard = () => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Overview Dashboard</h1>
          <p className="text-sm text-slate-400">Track aggregate performance, streaks, and consistency scores.</p>
        </div>
        <Link
          to="/today"
          className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all shadow-md shadow-emerald-500/20"
        >
          <span>Open Today View</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Active Streak</span>
            <Flame className="w-4 h-4 text-orange-400" />
          </div>
          <p className="text-2xl font-bold text-white">12 <span className="text-xs text-slate-500 font-normal">days</span></p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Completion Rate</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-white">88%</p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Habits Today</span>
            <CheckCircle2 className="w-4 h-4 text-teal-400" />
          </div>
          <p className="text-2xl font-bold text-white">4 / 5</p>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-medium">Subscription</span>
            <Calendar className="w-4 h-4 text-cyan-400" />
          </div>
          <p className="text-sm font-bold text-emerald-400 mt-1">164 days left</p>
        </div>
      </div>

      {/* Placeholder Note */}
      <div className="p-6 rounded-2xl bg-slate-900/30 border border-dashed border-slate-800 text-center py-12">
        <h3 className="font-semibold text-slate-300 text-base">Dashboard Metrics Module</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
          Detailed metrics, consistency heatmaps, and streak analytics will populate here as habit check-ins occur.
        </p>
      </div>
    </div>
  )
}

export default Dashboard
