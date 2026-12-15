import React, { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Bot,
  Send,
  Sparkles,
  TrendingUp,
  CheckCircle2,
  Clock,
  Target,
  ShieldCheck,
  RotateCcw,
  AlertCircle,
  Loader2,
  Crown
} from 'lucide-react'
import { Card } from '../components/ui/Card.jsx'
import { Button } from '../components/ui/Button.jsx'
import { Badge } from '../components/ui/Badge.jsx'
import { aiApi, getApiErrorMessage } from '../services/api.js'
import { useAuth } from '../hooks/useAuth.js'
import { useGuestAuth } from '../hooks/useGuestAuth.js'

const SUGGESTED_PROMPTS = [
  'How can I improve my habit consistency this week?',
  'Help me plan my study priorities for tomorrow.',
  'How should I structure my focus sessions?',
  'What is holding back my productivity score?'
]

const formatCurrentTime = () => {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export const AiCoach = () => {
  const { isAuthenticated, isLoading: isAuthLoading } = useAuth()
  const { requireAuthOrPrompt } = useGuestAuth()
  const [coachState, setCoachState] = useState(null)
  const [loadingContext, setLoadingContext] = useState(true)
  const [contextError, setContextError] = useState('')

  const [messages, setMessages] = useState([])
  const [inputText, setInputText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [chatError, setChatError] = useState('')
  const messagesEndRef = useRef(null)
  const idCounterRef = useRef(1)

  useEffect(() => {
    if (isAuthLoading) return
    if (!isAuthenticated) {
      setCoachState(null)
      setContextError('')
      setMessages([
        {
          id: 'msg_guest_01',
          sender: 'coach',
          category: 'Guest Preview',
          text: 'Welcome to EUPRESIA AI Coach. Sign in or create a free account to connect your real habit, task, and focus telemetry and ask personalized productivity questions.',
          time: formatCurrentTime()
        }
      ])
      setLoadingContext(false)
      return
    }
    let cancelled = false
    aiApi
      .getCoachContext()
      .then((res) => {
        if (cancelled) return
        const payload = res.data?.data || null
        setCoachState(payload)
        setContextError('')
        if (payload?.context) {
          const c = payload.context
          setMessages([
            {
              id: 'msg_init_01',
              sender: 'coach',
              category: 'Weekly Briefing',
              text: `Hi ${c.firstName}! Your current Productivity Score today is ${c.todayScore}% (${c.habitsCompletedWeek} habit check-ins, ${c.tasksCompletedWeek} completed tasks, and ${c.focusMinutesWeek} focus minutes this week). Ask me anything about your routines, focus blocks, or daily planning.`,
              time: formatCurrentTime()
            }
          ])
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setContextError(getApiErrorMessage(err, 'Failed to load AI Coach context.'))
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingContext(false)
      })
    return () => {
      cancelled = true
    }
  }, [isAuthLoading, isAuthenticated])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isSending])

  const sendUserMessage = async (textToSend) => {
    const trimmed = textToSend.trim()
    if (!trimmed || isSending) return

    if (
      !requireAuthOrPrompt({
        type: 'AI_CHAT',
        route: '/coach',
        label: 'chat with your AI Coach'
      })
    ) {
      return
    }

    const userMsg = {
      id: `msg_usr_${idCounterRef.current++}`,
      sender: 'user',
      text: trimmed,
      time: formatCurrentTime()
    }

    setMessages((prev) => [...prev, userMsg])
    setInputText('')
    setChatError('')
    setIsSending(true)

    try {
      const res = await aiApi.chatWithCoach(trimmed)
      const data = res.data?.data
      if (data?.quota) {
        setCoachState((prev) => (prev ? { ...prev, quota: { ...prev.quota, ...data.quota } } : prev))
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_bot_${idCounterRef.current++}`,
          sender: 'coach',
          category: `${data?.provider || 'AI'} • ${data?.model || 'Coach'}`,
          text: data?.reply || 'No response received.',
          time: formatCurrentTime()
        }
      ])
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Unable to reach AI Coach.')
      setChatError(msg)
      setMessages((prev) => [
        ...prev,
        {
          id: `msg_err_${idCounterRef.current++}`,
          sender: 'error',
          category: 'Provider Notice',
          text: msg,
          time: formatCurrentTime()
        }
      ])
    } finally {
      setIsSending(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendUserMessage(inputText)
    }
  }

  const handleResetChat = () => {
    const c = coachState?.context
    setChatError('')
    setMessages(
      c
        ? [
            {
              id: `msg_reset_${idCounterRef.current++}`,
              sender: 'coach',
              category: 'Weekly Briefing',
              text: `Fresh session started. Your current Productivity Score today is ${c.todayScore}% with ${c.focusMinutesWeek} focus minutes logged this week.`,
              time: formatCurrentTime()
            }
          ]
        : []
    )
  }

  const ctx = coachState?.context
  const quota = coachState?.quota
  const provider = coachState?.provider

  if (loadingContext) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-[var(--text-secondary)] gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--text-primary)]" />
        <p className="text-sm font-medium">Getting things ready...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-150">
      {contextError && (
        <div className="p-3.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-center gap-2 text-xs text-[var(--text-primary)]">
          <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-primary)]" />
          <span>{contextError}</span>
        </div>
      )}

      {/* 1. Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <Badge variant={quota?.isPremium ? 'emerald' : 'default'} size="sm">
              {quota?.isPremium ? 'Premium AI Access' : 'Free Plan Quota'}
            </Badge>
            {quota && (
              <span className="text-xs text-[var(--text-secondary)]">
                {quota.used} / {quota.limit} monthly requests used ({quota.periodKey})
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight flex items-center gap-2.5">
            <Bot className="w-7 h-7 text-[var(--text-primary)]" />
            <span>AI Coach</span>
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            A clearer way forward. Let&apos;s think through it together.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {!quota?.isPremium && (
            <Link to="/settings?tab=session">
              <Button variant="primary" size="xs" icon={Crown}>
                Upgrade (₹99+)
              </Button>
            </Link>
          )}
          <Button variant="outline" size="xs" icon={RotateCcw} onClick={handleResetChat}>
            Reset Chat
          </Button>
        </div>
      </div>

      {/* Provider Status Banner if API key missing */}
      {provider && !provider.configured && (
        <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-default)] flex items-start gap-3 text-xs text-[var(--text-primary)]">
          <AlertCircle className="w-4 h-4 text-[var(--text-primary)] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-[var(--text-primary)]">AI Provider Credentials Not Configured</p>
            <p className="text-[var(--text-primary)] mt-0.5">
              Your live productivity metrics and monthly quota tracking are active, but live AI chat responses require configuring <code className="px-1 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-primary)]">AI_API_KEY</code> on the server.
            </p>
          </div>
        </div>
      )}

      {/* 2. Live Weekly Performance Summary */}
      {ctx && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card className="p-4 bg-[var(--bg-surface)] border-[var(--border-default)]">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
              <span>Today Score</span>
              <TrendingUp className="w-4 h-4 text-[var(--text-primary)]" />
            </div>
            <p className="text-2xl font-black text-[var(--text-primary)]">{ctx.todayScore}%</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">0.50H + 0.30T + 0.20F</p>
          </Card>

          <Card className="p-4 bg-[var(--bg-surface)] border-[var(--border-default)]">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
              <span>Weekly Habits</span>
              <CheckCircle2 className="w-4 h-4 text-[var(--text-primary)]" />
            </div>
            <p className="text-2xl font-black text-[var(--text-primary)]">{ctx.habitsCompletedWeek}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{ctx.activeHabitsCount} active routines</p>
          </Card>

          <Card className="p-4 bg-[var(--bg-surface)] border-[var(--border-default)]">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
              <span>Weekly Tasks</span>
              <Target className="w-4 h-4 text-[var(--text-primary)]" />
            </div>
            <p className="text-2xl font-black text-[var(--text-primary)]">{ctx.tasksCompletedWeek}</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{ctx.tasksPendingWeek} pending this week</p>
          </Card>

          <Card className="p-4 bg-[var(--bg-surface)] border-[var(--border-default)]">
            <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] mb-1">
              <span>Weekly Focus</span>
              <Clock className="w-4 h-4 text-[var(--text-primary)]" />
            </div>
            <p className="text-2xl font-black text-[var(--text-primary)]">{ctx.focusMinutesWeek}m</p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Level {ctx.level} • {ctx.totalXp} XP</p>
          </Card>
        </div>
      )}

      {/* 3. Main Chat Interface */}
      <Card className="p-0 overflow-hidden bg-[var(--bg-surface)] border-[var(--border-default)] flex flex-col">
        <div className="px-5 py-3.5 border-b border-[var(--border-default)] flex items-center justify-between bg-[var(--bg-secondary)]">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
            <Sparkles className="w-4 h-4 text-[var(--text-primary)]" />
            <span>Coach Conversation</span>
          </div>
          {quota && (
            <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
              Remaining this month: <strong className="text-[var(--text-primary)]">{quota.remaining}</strong>
            </span>
          )}
        </div>

        {/* Messages Feed */}
        <div className="p-5 space-y-4 max-h-[420px] overflow-y-auto">
          {messages.map((msg) => {
            const isUser = msg.sender === 'user'
            const isErr = msg.sender === 'error'
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                    isUser
                      ? 'bg-[var(--accent-primary)] text-[var(--text-secondary)] font-medium'
                      : isErr
                      ? 'bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-secondary)] border border-[var(--border-default)] text-[var(--text-primary)]'
                  }`}
                >
                  {!isUser && msg.category && (
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider block mb-1 ${
                        isErr ? 'text-[var(--text-primary)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {msg.category}
                    </span>
                  )}
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                  <span
                    className={`text-[10px] block mt-1.5 ${
                      isUser ? 'text-[var(--text-secondary)] text-right' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {msg.time}
                  </span>
                </div>
              </div>
            )
          })}

          {isSending && (
            <div className="flex justify-start">
              <div className="rounded-2xl px-4 py-3 bg-[var(--bg-secondary)] border border-[var(--border-default)] text-xs text-[var(--text-secondary)] flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--text-primary)]" />
                <span>Analyzing your productivity context...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Suggested Prompts */}
        <div className="px-5 py-3 border-t border-[var(--border-default)] bg-[var(--bg-secondary)] flex items-center gap-2 overflow-x-auto scrollbar-none">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isSending}
              onClick={() => sendUserMessage(prompt)}
              className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] hover:border-[var(--border-default)] text-xs text-[var(--text-primary)] hover:text-[var(--text-primary)] whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Chat Input */}
        <div className="p-4 border-t border-[var(--border-default)] bg-[var(--bg-secondary)]">
          {chatError && (
            <p className="text-xs text-[var(--text-primary)] mb-2">{chatError}</p>
          )}
          <div className="flex items-end gap-2.5">
            <textarea
              rows={2}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about your habits, focus sessions, or tomorrow's plan... (Enter to send)"
              className="flex-1 bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--border-default)] resize-none"
            />
            <Button
              variant="primary"
              size="sm"
              icon={Send}
              disabled={!inputText.trim() || isSending}
              onClick={() => sendUserMessage(inputText)}
              className="shrink-0 h-10"
            >
              Send
            </Button>
          </div>
        </div>
      </Card>

      {/* 4. Privacy & Data Boundary Notice */}
      <div className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-default)] flex items-start gap-3 text-xs text-[var(--text-secondary)]">
        <ShieldCheck className="w-4 h-4 text-[var(--text-primary)] shrink-0 mt-0.5" />
        <div>
          <strong className="text-[var(--text-primary)]">Privacy & Data Boundary:</strong> Only aggregated productivity metrics (completion counts, focus minutes, score, and level) are included in coach prompts. Passwords, authentication tokens, emails, and private notes are never sent to external AI providers.
        </div>
      </div>
    </div>
  )
}

export default AiCoach
