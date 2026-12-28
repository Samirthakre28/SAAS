import React, { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { useTheme } from '../hooks/useTheme.js'

const GIS_SCRIPT_SRC = 'https://accounts.google.com/gsi/client'
const GIS_LOAD_TIMEOUT_MS = 12000

let gisLoadPromise = null
let initializedClientId = null
let activeOnCredential = null
let activeOnError = null

const normalizeClientId = (raw) =>
  typeof raw === 'string' ? raw.replace(/^['"]|['"]$/g, '').trim() : ''

const loadGoogleIdentityScript = () => {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Sign-In is only available in a browser.'))
  }
  if (window.google?.accounts?.id) {
    return Promise.resolve(window.google)
  }
  if (!gisLoadPromise) {
    gisLoadPromise = new Promise((resolve, reject) => {
      let settled = false
      const finishResolve = (google) => {
        if (settled) return
        settled = true
        clearTimeout(timeoutId)
        resolve(google)
      }
      const finishReject = (error) => {
        if (settled) return
        settled = true
        clearTimeout(timeoutId)
        gisLoadPromise = null
        reject(error)
      }

      const timeoutId = setTimeout(() => {
        finishReject(
          new Error(
            'Google Sign-In timed out while loading. Please check your network connection or ad blocker and try again.'
          )
        )
      }, GIS_LOAD_TIMEOUT_MS)

      const existing = document.querySelector(`script[src="${GIS_SCRIPT_SRC}"]`)
      if (existing) {
        if (window.google?.accounts?.id) {
          finishResolve(window.google)
          return
        }
        existing.addEventListener(
          'load',
          () => {
            if (window.google?.accounts?.id) {
              finishResolve(window.google)
            } else {
              finishReject(new Error('Google Identity Services did not initialize cleanly.'))
            }
          },
          { once: true }
        )
        existing.addEventListener(
          'error',
          () => {
            existing.remove()
            finishReject(
              new Error(
                'Unable to load Google Sign-In script. Check your network or blocker settings.'
              )
            )
          },
          { once: true }
        )
        return
      }

      const script = document.createElement('script')
      script.src = GIS_SCRIPT_SRC
      script.async = true
      script.defer = true
      script.onload = () => {
        if (window.google?.accounts?.id) {
          finishResolve(window.google)
        } else {
          finishReject(new Error('Google Identity Services did not initialize cleanly.'))
        }
      }
      script.onerror = () => {
        script.remove()
        finishReject(
          new Error('Unable to load Google Sign-In script. Check your network or blocker settings.')
        )
      }
      document.head.appendChild(script)
    })
  }
  return gisLoadPromise
}

/**
 * Official Google Identity Services ("Continue with Google") button.
 * Receives a signed Google ID token (credential) and forwards it to the parent handler
 * without ever storing tokens in Web Storage.
 */
export const GoogleSignInButton = ({
  onCredential,
  onError,
  disabled = false,
  isBusy = false,
  text = 'continue_with'
}) => {
  const { isDark } = useTheme()
  const buttonContainerRef = useRef(null)

  const clientId = normalizeClientId(import.meta.env.VITE_GOOGLE_CLIENT_ID)
  const [scriptState, setScriptState] = useState(() => {
    if (!clientId) return 'unconfigured'
    return typeof window !== 'undefined' && window.google?.accounts?.id ? 'ready' : 'loading'
  })
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    activeOnCredential = onCredential
  }, [onCredential])

  useEffect(() => {
    activeOnError = onError
  }, [onError])

  useEffect(() => {
    if (!clientId) return undefined
    let cancelled = false

    loadGoogleIdentityScript()
      .then((google) => {
        if (cancelled || !buttonContainerRef.current) return

        try {
          // Initialize GIS only once per Client ID to avoid duplicate init warnings and lost callbacks
          if (initializedClientId !== clientId) {
            google.accounts.id.initialize({
              client_id: clientId,
              ux_mode: 'popup',
              auto_select: false,
              callback: async (response) => {
                if (!response?.credential) {
                  activeOnError?.('Google did not return a credential. Please try again.')
                  return
                }
                try {
                  await activeOnCredential?.(response.credential)
                } catch (err) {
                  activeOnError?.(
                    err?.message || 'Unable to verify Google sign-in. Please try again.'
                  )
                }
              },
              error_callback: (err) => {
                if (err?.type === 'popup_closed') {
                  activeOnError?.('Google sign-in was cancelled.')
                } else if (err?.type === 'popup_failed_to_open') {
                  activeOnError?.(
                    'Google sign-in popup was blocked. Please allow popups for this site and try again.'
                  )
                } else {
                  const detail = err?.type ? ` (${err.type})` : ''
                  activeOnError?.(`Unable to complete Google sign-in${detail}. Please try again.`)
                }
              }
            })
            initializedClientId = clientId
          }

          buttonContainerRef.current.innerHTML = ''
          const containerWidth = Math.max(
            240,
            Math.min(400, Math.floor(buttonContainerRef.current.clientWidth || 340))
          )
          google.accounts.id.renderButton(buttonContainerRef.current, {
            type: 'standard',
            theme: isDark ? 'filled_black' : 'outline',
            size: 'large',
            text,
            shape: 'pill',
            logo_alignment: 'left',
            width: containerWidth
          })
          setScriptState('ready')
        } catch (err) {
          setScriptState('error')
          activeOnError?.(
            err?.message || 'Unable to initialize Google Sign-In. Please refresh and try again.'
          )
        }
      })
      .catch((err) => {
        if (cancelled) return
        setScriptState('error')
        activeOnError?.(
          err?.message || 'Unable to load Google Sign-In. Please check your connection and try again.'
        )
      })

    return () => {
      cancelled = true
    }
  }, [clientId, isDark, text, retryCount])

  const handleFallbackClick = () => {
    if (!clientId) {
      onError?.(
        'Google Sign-In is not configured yet (missing VITE_GOOGLE_CLIENT_ID). Please try again later.'
      )
      return
    }
    if (scriptState === 'error') {
      gisLoadPromise = null
      setScriptState('loading')
      setRetryCount((prev) => prev + 1)
    }
  }

  return (
    <div className="relative w-full">
      {clientId && scriptState !== 'error' ? (
        <div
          className={`relative flex items-center justify-center min-h-[44px] rounded-full transition-opacity ${
            disabled || isBusy ? 'opacity-60 pointer-events-none' : ''
          }`}
        >
          <div ref={buttonContainerRef} className="w-full flex justify-center min-h-[44px]" />
          {(scriptState === 'loading' || isBusy) && (
            <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-full bg-[var(--bg-secondary)]/90 border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)]">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--text-secondary)]" />
              <span>{isBusy ? 'Verifying with Google...' : 'Loading Google Sign-In...'}</span>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled || isBusy}
          onClick={handleFallbackClick}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-default)] hover:border-[var(--border-active)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>{scriptState === 'error' ? 'Retry Google Sign-In' : 'Continue with Google'}</span>
        </button>
      )}
    </div>
  )
}

export default GoogleSignInButton
