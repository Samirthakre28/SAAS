import React from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'
import { Modal } from './ui/Modal.jsx'
import { Button } from './ui/Button.jsx'
import { useGuestAuth } from '../hooks/useGuestAuth.js'

const CONTEXTUAL_COPY = {
  CREATE_TASK: {
    heading: 'Make this task yours.',
    description:
      'Create a free account to save your tasks and keep track of everything you accomplish.'
  },
  CREATE_HABIT: {
    heading: 'Make consistency a part of your day.',
    description:
      'Save your habits, build streaks and see how small actions add up.'
  },
  START_FOCUS: {
    heading: 'Make time for what matters.',
    description:
      'Sign in to save your focus sessions and track your progress.'
  },
  VIEW_ANALYTICS: {
    heading: "See how far you've come.",
    description:
      'Create an account to build your personal productivity history.'
  },
  VIEW_YEARLY: {
    heading: "See how far you've come.",
    description:
      'Create an account to build your personal productivity history.'
  },
  DEFAULT: {
    heading: 'Your journey deserves to be saved.',
    description:
      'A little progress every day adds up to something remarkable. Create your account to keep everything in one place.'
  }
}

const BENEFITS = [
  'Keep your habits and tasks saved.',
  'Track your progress over time.',
  'Build your productivity journey.'
]

export const LoginRequiredModal = () => {
  const { isLoginModalOpen, closeLoginModal, pendingAction, clearPendingAction } = useGuestAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const returnPath = pendingAction?.route || location.pathname || '/overview'
  const copy = CONTEXTUAL_COPY[pendingAction?.type] || CONTEXTUAL_COPY.DEFAULT

  const handleGoToRegister = () => {
    closeLoginModal()
    navigate('/register', {
      state: { from: { pathname: returnPath } }
    })
  }

  const handleGoToLogin = () => {
    closeLoginModal()
    navigate('/login', {
      state: { from: { pathname: returnPath } }
    })
  }

  const handleContinueExploring = () => {
    clearPendingAction()
    closeLoginModal()
  }

  return (
    <Modal
      isOpen={isLoginModalOpen}
      onClose={handleContinueExploring}
      title="EUPRESIA"
      maxWidth="max-w-md"
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <h3 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            {copy.heading}
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            {copy.description}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[var(--bg-cream)] border border-[var(--border-default)] space-y-2">
          {BENEFITS.map((benefit) => (
            <div key={benefit} className="flex items-center gap-2.5 text-xs text-[var(--text-primary)]">
              <Check className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
              <span>{benefit}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2.5">
          <Button
            variant="primary"
            size="md"
            icon={ArrowRight}
            onClick={handleGoToRegister}
            className="w-full"
          >
            Create your free account
          </Button>
          <Button
            variant="secondary"
            size="md"
            onClick={handleGoToLogin}
            className="w-full"
          >
            Already have an account? Log in
          </Button>
        </div>

        <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <p className="text-[11px] text-[var(--text-secondary)]">
            Your next chapter starts with one small step.
          </p>
          <button
            type="button"
            onClick={handleContinueExploring}
            className="text-xs font-semibold text-[var(--text-primary)] hover:underline shrink-0 cursor-pointer"
          >
            Continue exploring
          </button>
        </div>
      </div>
    </Modal>
  )
}

export default LoginRequiredModal
