import React, { useEffect } from 'react'
import { X } from 'lucide-react'

/**
 * Modal Component — Accessible Dialog Overlay
 * 
 * Features:
 * - 16px radius (rounded-2xl)
 * - Elevated surface (#1A2130) with clean hairline border
 * - Refined atmospheric backdrop blur
 * - Keyboard escape listener & body scroll lock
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
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#080B11]/80 backdrop-blur-md transition-opacity"
        onClick={onClose}
      />

      {/* Dialog Frame */}
      <div
        className={`relative w-full ${maxWidth} bg-[#1A2130] border border-white/[0.10] rounded-2xl shadow-2xl overflow-hidden z-10 transition-all`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-white/[0.08] bg-[#131823]/60">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-[#F8FAFC] tracking-tight">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[#94A3B8] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.08] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 max-h-[80vh] overflow-y-auto">
          {children}
        </div>
      </div>
    </div>
  )
}

export default Modal
