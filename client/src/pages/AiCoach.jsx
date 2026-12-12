import React, { useState, useRef, useEffect } from 'react'
import {
  Bot,
  Send,
  Sparkles,
  TrendingUp,
  CheckCircle2,
  Clock,
  Target,
  Lightbulb,
  Check,
  Calendar,
  ShieldCheck,
  RotateCcw,
  Brain
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { mockAiCoach, mockProductivityScore, mockFocusSummary } from '../data/mockData.js'

// Deterministic response generator based on query keywords
const getCoachResponse = (text) => {
  const lower = text.toLowerCase()

  if (lower.includes('consist') || lower.includes('habit') || lower.includes('streak')) {
    return {
      category: 'Habit Consistency',
      text: "Based on your 14/16 habit completion record, here is a 3-part blueprint to fortify your consistency:\n\n1. **Habit Stacking**: Anchor your lagging Hydration habit (currently 73%) directly to your morning LeetCode session—drink 500ml before starting the first problem.\n2. **Protect the Anchor**: Your 14-day algorithm streak is your strongest psychological anchor. Keep it non-negotiable before 9:00 AM.\n3. **Never Miss Twice Rule**: If you miss an afternoon workout due to lectures, do a 15-minute mobility stretch before bed to preserve the behavioral pattern."
    }
  }

  if (lower.includes('plan') || lower.includes('tomorrow') || lower.includes('schedule') || lower.includes('routine')) {
    return {
      category: 'Daily Planning',
      text: "Here is an optimized daily plan for tomorrow tailored to combat your observed 3:00 PM–6:00 PM energy drop:\n\n• **08:00 AM – 09:00 AM**: Morning LeetCode / DSA Practice (Unbroken streak focus)\n• **09:30 AM – 01:00 PM**: Academic Lectures & Classes\n• **01:30 PM – 02:45 PM**: OS Assignment 3 (High-priority study block, scheduled right after lunch before fatigue hits)\n• **03:30 PM – 04:30 PM**: Low-friction administrative tasks (lab report formatting)\n• **06:00 PM – 07:15 PM**: Evening Gym Session\n• **09:00 PM – 09:30 PM**: Daily Review & Task prep for the next day"
    }
  }

  if (lower.includes('focus') || lower.includes('pomodoro') || lower.includes('session') || lower.includes('deep work')) {
    return {
      category: 'Focus Optimization',
      text: "Your telemetry shows 1,225 minutes of focus time this week (~20.4 hours), but longer unstructured blocks suffered a high drop-off rate. Here is how to structure them:\n\n• **25m Focus / 5m Break (Pomodoro)**: Ideal for dense conceptual tasks like OS Virtual Memory and algorithm problem solving.\n• **50m Focus / 10m Break**: Best for uninterrupted coding sprints and report writing.\n• **Active Rest Rule**: During breaks, step away from screens entirely. Physical displacement prevents cognitive residue from leaking into your next block."
    }
  }

  if (lower.includes('score') || lower.includes('formula') || lower.includes('84') || lower.includes('metric')) {
    return {
      category: 'Productivity Analysis',
      text: "Your overall Productivity Score of 84% is calculated using the weighted formula: 0.50H + 0.30T + 0.20F.\n\n• **Habits (88%)**: Yields 44.0 points (14 of 16 targets achieved).\n• **Tasks (80%)**: Yields 24.0 points (8 of 10 tasks completed).\n• **Focus (80%)**: Yields 16.0 points (~20.4h logged against a 24.5h benchmark).\n\nTo cross the **90% Honor Roll threshold**, completing the 2 deferred afternoon tasks and logging one additional 25m focus block will immediately bring your score to 91%."
    }
  }

  return {
    category: 'General Coaching',
    text: "I've reviewed your sample telemetry for Term Week 10. You're maintaining an impressive 84% productivity score and a 14-day morning coding streak! However, your afternoon deep work blocks (3 PM–6 PM) show a 40% task postponement rate.\n\nTry asking me:\n• 'How can I improve my consistency?'\n• 'Help me plan tomorrow.'\n• 'How should I divide my focus sessions?'\n• 'Why is my productivity score 84%?'"
  }
}

// Initial seed messages
const INITIAL_MESSAGES = [
  {
    id: 'msg_init_01',
    sender: 'coach',
    category: 'Weekly Briefing',
    text: "Hello Alex! I am your simulated Student OS Academic Performance Coach. I've reviewed your sample telemetry for Term Week 10 (Nov 02 – Nov 08, 2026). You're maintaining an 84% productivity score with flawless morning momentum, but afternoon focus blocks need structured adjustments. How can I help you optimize your week?",
    time: '10:00 AM'
  }
]

// Suggested prompt chips
const SUGGESTED_PROMPTS = [
  'How can I improve my consistency?',
  'Help me plan tomorrow.',
  'How should I divide my focus sessions?',
  'Why is my productivity score 84%?'
]

const formatCurrentTime = () => {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export const AiCoach = () => {
  const [messages, setMessages] = useState(INITIAL_MESSAGES)
  const [inputText, setInputText] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [acceptedSuggestions, setAcceptedSuggestions] = useState([])
  const [dismissedSuggestions, setDismissedSuggestions] = useState([])
  const messagesEndRef = useRef(null)
  const idCounterRef = useRef(2)

  // Scroll to bottom on new messages or typing state change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

  const sendUserMessage = (textToSend) => {
    const trimmed = textToSend.trim()
    if (!trimmed || isTyping) return

    const currentId = `msg_usr_${idCounterRef.current++}`
    const timeStr = formatCurrentTime()

    const userMsg = {
      id: currentId,
      sender: 'user',
      text: trimmed,
      time: timeStr
    }

    setMessages((prev) => [...prev, userMsg])
    setInputText('')
    setIsTyping(true)

    // Simulate brief local deliberation (no fake network calls, pure local state)
    setTimeout(() => {
      const response = getCoachResponse(trimmed)
      const botId = `msg_bot_${idCounterRef.current++}`
      const botTime = formatCurrentTime()

      setMessages((prev) => [
        ...prev,
        {
          id: botId,
          sender: 'coach',
          category: response.category,
          text: response.text,
          time: botTime
        }
      ])
      setIsTyping(false)
    }, 500)
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    sendUserMessage(inputText)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendUserMessage(inputText)
    }
  }

  const handlePromptClick = (prompt) => {
    sendUserMessage(prompt)
  }

  const handleApplySuggestion = (id) => {
    if (!acceptedSuggestions.includes(id)) {
      setAcceptedSuggestions((prev) => [...prev, id])
    }
  }

  const handleDismissSuggestion = (id) => {
    if (!dismissedSuggestions.includes(id)) {
      setDismissedSuggestions((prev) => [...prev, id])
    }
  }

  const handleResetChat = () => {
    setMessages(INITIAL_MESSAGES)
    setInputText('')
    setIsTyping(false)
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-10 animate-in fade-in duration-150">
      {/* =========================================================================
          1. PAGE HEADER
      ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <Badge variant="purple" size="sm">
              <Sparkles className="w-3 h-3 text-purple-400" />
              Simulated Demo
            </Badge>
            <Badge variant="default" size="sm">
              Sample Student Metrics
            </Badge>
            <span className="text-[11px] text-slate-500 font-medium">
              Term Week 10
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            AI Coach
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            Review your weekly execution patterns, diagnose afternoon productivity drop-offs, and simulate personalized academic coaching actions.
          </p>
        </div>

        {/* Engine status indicator */}
        <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 text-xs self-start sm:self-auto shrink-0 shadow-sm">
          <div className="flex items-center gap-2 text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-semibold text-slate-200">Local Rule Engine</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            Privacy: <span className="text-emerald-400 font-semibold">100% On-Device</span>
          </p>
        </div>
      </div>

      {/* =========================================================================
          2. WEEKLY PERFORMANCE OVERVIEW
      ========================================================================= */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-400 gap-2">
          <div className="flex items-center gap-2 font-medium">
            <Calendar className="w-4 h-4 text-emerald-400" />
            <span className="text-white font-semibold">Weekly Telemetry Overview:</span>
            <span>Nov 02 – Nov 08, 2026 • Term Week 10</span>
          </div>
          <span className="text-[11px] text-slate-400 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800 self-start sm:self-auto">
            Derived from verified sample logs
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* Productivity Score */}
          <Card className="p-4 bg-slate-900/70 border-slate-800 hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Productivity</span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-white">
                {mockProductivityScore.overall}%
              </span>
              <Badge variant="emerald" size="sm">+4% vs W09</Badge>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              Formula: <span className="text-slate-300 font-mono">0.50H + 0.30T + 0.20F</span>
            </p>
          </Card>

          {/* Habits Completed */}
          <Card className="p-4 bg-slate-900/70 border-slate-800 hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Habits</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-emerald-400">
                {mockProductivityScore.components.habitConsistency.completed} / {mockProductivityScore.components.habitConsistency.eligible}
              </span>
              <span className="text-xs text-slate-400 font-medium">88%</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              Morning coding streak: <span className="text-slate-300 font-medium">14 days</span>
            </p>
          </Card>

          {/* Tasks Completed */}
          <Card className="p-4 bg-slate-900/70 border-slate-800 hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Tasks</span>
              <Target className="w-4 h-4 text-amber-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-amber-400">
                {mockProductivityScore.components.taskCompletion.completed} / {mockProductivityScore.components.taskCompletion.eligible}
              </span>
              <span className="text-xs text-slate-400 font-medium">80%</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              Deferred: <span className="text-amber-400 font-medium">2 afternoon tasks</span>
            </p>
          </Card>

          {/* Focus Time */}
          <Card className="p-4 bg-slate-900/70 border-slate-800 hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-medium uppercase tracking-wider">Focus Time</span>
              <Clock className="w-4 h-4 text-blue-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-blue-400">
                20.4h
              </span>
              <span className="text-xs text-slate-400 font-medium">1,225m</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-2">
              Today: <span className="text-slate-300 font-medium">{mockFocusSummary.todayMinutes}m / {mockFocusSummary.targetMinutes}m target</span>
            </p>
          </Card>
        </div>
      </div>

      {/* =========================================================================
          3. WEEKLY AI REVIEW (SYNTHESIS & EVIDENCE)
      ========================================================================= */}
      <Card className="p-5 sm:p-6 bg-gradient-to-br from-slate-900 via-slate-900 to-purple-950/20 border-purple-500/20 shadow-lg">
        <div className="flex flex-col sm:flex-row items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white shrink-0 shadow-lg shadow-purple-500/20">
            <Bot className="w-6 h-6" />
          </div>

          <div className="flex-1 w-full">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div>
                <h3 className="font-bold text-white text-base sm:text-lg">Weekly Coach Synthesis</h3>
                <p className="text-[11px] text-purple-300 font-medium">
                  Grounded in Week 10 sample telemetry • Non-destructive simulation
                </p>
              </div>
              <Badge variant="purple" size="sm">Week 10 Audit</Badge>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mt-2">
              {mockAiCoach.weeklySummary}
            </p>

            {/* Observations & Grounded Insights */}
            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Positive Observation */}
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-emerald-500/20">
                <div className="flex items-center gap-2 mb-1.5">
                  <Badge variant="emerald" size="sm">Positive Observation</Badge>
                </div>
                <h4 className="text-xs font-bold text-white mb-1">Morning Consistency Anchor</h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Your 14-day unbroken streak in Morning LeetCode / DSA confirms that conceptual learning is most resilient before 09:00 AM.
                </p>
              </div>

              {/* Area for Improvement */}
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-amber-500/20">
                <div className="flex items-center gap-2 mb-1.5">
                  <Badge variant="amber" size="sm">Area for Improvement</Badge>
                </div>
                <h4 className="text-xs font-bold text-white mb-1">Afternoon Energy Dip</h4>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Weekdays between 3:00 PM and 6:00 PM show a 40% task postponement rate, where large unstructured study blocks are frequently delayed.
                </p>
              </div>
            </div>

            {/* Grounding Evidence Callout */}
            <div className="mt-4 p-3.5 rounded-xl bg-slate-950/50 border border-slate-800 text-xs text-slate-400 flex items-start gap-3">
              <Brain className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-200">Supporting Ground Truth Evidence: </span>
                <span>
                  Directly backed by your 14/16 habit completion and 8/10 task completion rate. Both uncompleted tasks had scheduled deadlines in the 18:00–23:59 evening window.
                </span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* =========================================================================
          ACTIONABLE SUGGESTIONS
      ========================================================================= */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Recommended Adjustments
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Simulated interventions designed to recover afternoon task completion
            </p>
          </div>
          <span className="text-xs text-slate-400">
            {acceptedSuggestions.length} applied
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {mockAiCoach.actionableSuggestions
            .filter((sug) => !dismissedSuggestions.includes(sug.id))
            .map((sug) => {
              const isApplied = acceptedSuggestions.includes(sug.id)
              return (
                <Card key={sug.id} className="p-5 flex flex-col justify-between bg-slate-900/80 border-slate-800">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Badge variant="emerald" size="sm">
                        {sug.impact}
                      </Badge>
                      <Lightbulb className="w-4 h-4 text-amber-400" />
                    </div>
                    <h4 className="font-bold text-white text-sm mb-1">{sug.title}</h4>
                    <p className="text-xs text-slate-400 leading-relaxed">{sug.rationale}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                    {isApplied ? (
                      <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                        <Check className="w-4 h-4" />
                        Applied to Mock Schedule
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleDismissSuggestion(sug.id)}
                          className="text-xs text-slate-400 hover:text-slate-300 transition-colors"
                        >
                          Dismiss
                        </button>
                        <Button
                          variant="primary"
                          size="xs"
                          onClick={() => handleApplySuggestion(sug.id)}
                        >
                          Apply to Routine
                        </Button>
                      </>
                    )}
                  </div>
                </Card>
              )
            })}
        </div>
      </div>

      {/* =========================================================================
          4. COACH CHAT INTERFACE
      ========================================================================= */}
      <Card className="p-0 overflow-hidden flex flex-col h-[520px] bg-slate-900 border-slate-800 shadow-xl">
        {/* Chat Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-purple-600 flex items-center justify-center text-white shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white">Ask AI Coach</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
              </div>
              <p className="text-[11px] text-slate-400">
                Deterministic rule engine • Grounded in sample metrics
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetChat}
            className="flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-300 transition-colors px-2 py-1 rounded-lg hover:bg-slate-800"
            title="Reset chat conversation"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>

        {/* Suggested Prompt Chips */}
        <div className="px-5 py-2.5 bg-slate-950/50 border-b border-slate-800/80 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="text-[11px] font-semibold text-slate-400 shrink-0 uppercase tracking-wider">
            Quick Prompts:
          </span>
          {SUGGESTED_PROMPTS.map((prompt, idx) => (
            <button
              key={idx}
              type="button"
              disabled={isTyping}
              onClick={() => handlePromptClick(prompt)}
              className="text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700/80 border border-slate-700/60 px-2.5 py-1 rounded-lg shrink-0 transition-colors disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Message Thread */}
        <div className="flex-1 p-5 overflow-y-auto space-y-4 bg-slate-950/30">
          {messages.map((msg) => {
            const isUser = msg.sender === 'user'
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
              >
                {/* Avatar */}
                <div
                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center shrink-0 text-xs font-bold ${
                    isUser
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-purple-600 text-white'
                  }`}
                >
                  {isUser ? 'You' : <Bot className="w-4 h-4" />}
                </div>

                {/* Message Bubble */}
                <div className={`max-w-[85%] sm:max-w-lg ${isUser ? 'items-end' : 'items-start'}`}>
                  {msg.category && !isUser && (
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-purple-400 mb-1 ml-1">
                      {msg.category}
                    </span>
                  )}
                  <div
                    className={`p-3.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words ${
                      isUser
                        ? 'bg-emerald-500 text-slate-950 font-medium rounded-tr-none shadow-md shadow-emerald-500/10'
                        : 'bg-slate-900 text-slate-200 border border-slate-800 rounded-tl-none shadow-sm'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span
                    className={`block text-[10px] mt-1 px-1 ${
                      isUser ? 'text-right text-slate-400' : 'text-slate-400'
                    }`}
                  >
                    {msg.time}
                  </span>
                </div>
              </div>
            )
          })}

          {/* Typing State Indicator */}
          {isTyping && (
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-purple-600 flex items-center justify-center text-white shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-2xl rounded-tl-none p-3.5 text-xs text-slate-400 flex items-center gap-1.5">
                <span className="text-[11px] font-medium mr-1 text-purple-300">Coach is analyzing</span>
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Chat Input Bar */}
        <form
          onSubmit={handleFormSubmit}
          className="p-3 sm:p-4 border-t border-slate-800 bg-slate-900/80 flex items-center gap-2"
        >
          <div className="relative flex-1">
            <textarea
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isTyping}
              placeholder="Ask about your study schedule, consistency, or focus blocks... (Enter to send, Shift+Enter for newline)"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500/40 resize-none max-h-24 disabled:opacity-50"
            />
          </div>

          <Button
            variant="primary"
            size="sm"
            type="submit"
            disabled={!inputText.trim() || isTyping}
            icon={Send}
            className="shrink-0"
          >
            Send
          </Button>
        </form>
      </Card>

      {/* =========================================================================
          5. PRIVACY & LIMITATIONS ASSURANCE NOTICE
      ========================================================================= */}
      <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800/80 text-xs text-slate-400 flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-slate-300 shrink-0">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
        </div>
        <div className="flex-1">
          <h4 className="font-semibold text-slate-200 text-xs mb-0.5">
            Privacy Assurance & Simulation Notice
          </h4>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            This AI Coach experience is an on-device frontend simulation powered by local rule-based response models and sample metrics. No external AI services (such as OpenAI GPT or Google Gemini) are connected, and no personal tasks, habits, or private notes are transmitted across the network.
          </p>
        </div>
      </div>
    </div>
  )
}

export default AiCoach
