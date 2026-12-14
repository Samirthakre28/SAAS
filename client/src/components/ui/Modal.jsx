import React, { useEffect } from 'react'
import { X } from 'lucide-react'

/**
 * Modal Component — Accessible Dialog Overlay
 */
export const Modal = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg'
}) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose()
    }
    if (isOpen) {
      document.body.style.overflow = 'hidden'
      window.addEventListener('keydown', handleKeyDown)
    }
    return () => {
      document.body.style.overflow = 'unset'
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-150"
    >
      <div
        className="fixed inset-0 bg-black/40 dark:bg-black/65 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div
        style={{ boxShadow: 'var(--shadow-modal)' }}
        className={`relative w-full ${maxWidth} bg-[var(--bg-surface)] border border-[var(--border-default)] rounded-2xl overflow-hidden z-10 transition-all`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-[var(--border-default)] bg-[var(--bg-secondary)]/45">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[var(--text-primary)] tracking-tight">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]/50 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 max-h-[80vh] overflow-y-auto text-[var(--text-primary)]">
          {children}
        </div>
      </div>
    </div>
  )
}

export default Modal
