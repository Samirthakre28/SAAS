/**
 * Determines whether a GET /api/auth/me error is transient (rate limit, 5xx,
 * or network failure) and should NOT clear an already-established client session.
 *
 * Returns `false` for 401 (expired/invalid/unauthenticated) and other non-transient
 * client rejections so genuine auth failures always clear the session.
 *
 * @param {any} error
 * @returns {boolean}
 */
export const isTransientAuthError = (error) => {
  if (!error) return false
  const status = error.response?.status
  if (status === 401) return false
  if (status === 429) return true
  if (typeof status === 'number' && status >= 500 && status <= 599) return true
  if (!error.response || error.code === 'ERR_NETWORK') return true
  return false
}

export default isTransientAuthError
