import axios from 'axios'

export const resolveApiBaseUrl = (rawUrl) => {
  // On the production Vercel host, always use the same-origin /api rewrite proxy
  // so HttpOnly session cookies are stored first-party and persist reliably in Chrome PWAs.
  if (
    typeof window !== 'undefined' &&
    window.location?.hostname === 'eupresia.vercel.app'
  ) {
    return '/api'
  }
  const cleaned =
    typeof rawUrl === 'string'
      ? rawUrl.trim().replace(/^['"]|['"]$/g, '').replace(/\/+$/, '')
      : ''
  if (!cleaned) return '/api'
  if (/\/api$/i.test(cleaned)) {
    return `${cleaned.slice(0, -4)}/api`
  }
  return `${cleaned}/api`
}

const API_BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_URL)
const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete'])

let inMemoryCsrfToken = null
let csrfBootstrapPromise = null

export const clearCsrfToken = () => {
  inMemoryCsrfToken = null
  csrfBootstrapPromise = null
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest'
  }
})

const ensureCsrfToken = async () => {
  if (inMemoryCsrfToken) return inMemoryCsrfToken
  if (!csrfBootstrapPromise) {
    csrfBootstrapPromise = axios
      .get(`${API_BASE_URL}/auth/csrf-token`, {
        withCredentials: true,
        headers: { 'X-Requested-With': 'XMLHttpRequest' }
      })
      .then((res) => {
        const token = res.headers?.['x-csrf-token'] || res.data?.data?.csrfToken || null
        if (token) inMemoryCsrfToken = token
        return inMemoryCsrfToken
      })
      .catch(() => null)
      .finally(() => {
        csrfBootstrapPromise = null
      })
  }
  return csrfBootstrapPromise
}

/**
 * Extracts a consistent, user-safe error message from an Axios error response.
 * Never exposes internal stack traces or raw tokens.
 *
 * @param {any} error
 * @param {string} [fallback]
 * @returns {string}
 */
export const getApiErrorMessage = (
  error,
  fallback = "Something didn't go as planned. Please try again."
) => {
  if (!error) return fallback
  const data = error.response?.data
  if (data) {
    if (Array.isArray(data.details) && data.details.length > 0 && data.details[0]?.message) {
      return data.details[0].message
    }
    if (typeof data.message === 'string' && data.message.trim()) {
      return data.message
    }
  }
  if (error.code === 'ERR_NETWORK') {
    return 'Unable to reach the EUPRESIA server. Please ensure the backend is running.'
  }
  if (typeof error.message === 'string' && error.message.trim()) {
    return error.message
  }
  return fallback
}

// Request interceptor: attach in-memory CSRF token on state-changing requests
api.interceptors.request.use(
  async (config) => {
    const method = String(config.method || 'get').toLowerCase()
    if (MUTATING_METHODS.has(method)) {
      const token = inMemoryCsrfToken || (await ensureCsrfToken())
      if (token) {
        config.headers = config.headers || {}
        config.headers['X-CSRF-Token'] = token
      }
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor for CSRF token hydration & consistent error normalization
api.interceptors.response.use(
  (response) => {
    const headerToken = response.headers?.['x-csrf-token']
    const bodyToken = response.data?.data?.csrfToken
    if (headerToken || bodyToken) {
      inMemoryCsrfToken = headerToken || bodyToken
    }
    return response
  },
  (error) => {
    if (error.response?.status === 403 && inMemoryCsrfToken) {
      inMemoryCsrfToken = null
    }
    error.userMessage = getApiErrorMessage(error)
    return Promise.reject(error)
  }
)

export const authApi = {
  getSession: () => api.get('/auth/session'),
  googleAuth: (idToken, mode = 'auto') => api.post('/auth/google', { idToken, mode }),
  completeProfile: (payload) => api.post('/auth/complete-profile', payload),
  linkGoogle: (idToken) => api.post('/auth/google/link', { idToken }),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me'),
  requestVerification: () => api.post('/auth/request-verification'),
  verifyEmail: (token) => api.post('/auth/verify-email', { token })
}

export const habitsApi = {
  list: (params = {}) => api.get('/habits', { params }),
  getById: (habitId) => api.get(`/habits/${habitId}`),
  create: (payload) => api.post('/habits', payload),
  update: (habitId, payload) => api.patch(`/habits/${habitId}`, payload),
  pause: (habitId) => api.post(`/habits/${habitId}/pause`),
  resume: (habitId) => api.post(`/habits/${habitId}/resume`),
  archive: (habitId) => api.post(`/habits/${habitId}/archive`),
  checkIn: (habitId, payload = {}) => api.post(`/habits/${habitId}/checkin`, payload),
  updateCheckIn: (habitId, payload) => api.patch(`/habits/${habitId}/checkin`, payload),
  undoCheckIn: (habitId, scheduledDate) =>
    api.delete(`/habits/${habitId}/checkin`, {
      params: scheduledDate ? { scheduledDate } : undefined
    }),
  getLogs: (habitId, params = {}) => api.get(`/habits/${habitId}/logs`, { params }),
  getStats: (habitId, params = {}) => api.get(`/habits/${habitId}/stats`, { params })
}

export const goalsApi = {
  list: (params = {}) => api.get('/goals', { params }),
  getById: (goalId) => api.get(`/goals/${goalId}`),
  create: (payload) => api.post('/goals', payload),
  update: (goalId, payload) => api.patch(`/goals/${goalId}`, payload),
  remove: (goalId) => api.delete(`/goals/${goalId}`)
}

export const tasksApi = {
  list: (params = {}) => api.get('/tasks', { params }),
  getById: (taskId) => api.get(`/tasks/${taskId}`),
  create: (payload) => api.post('/tasks', payload),
  update: (taskId, payload) => api.patch(`/tasks/${taskId}`, payload),
  remove: (taskId) => api.delete(`/tasks/${taskId}`),
  complete: (taskId) => api.post(`/tasks/${taskId}/complete`),
  reopen: (taskId) => api.post(`/tasks/${taskId}/reopen`),
  getStats: () => api.get('/tasks/stats')
}

export const focusApi = {
  start: (payload) => api.post('/focus/start', payload),
  pause: (sessionId) => api.post(`/focus/${sessionId}/pause`),
  resume: (sessionId) => api.post(`/focus/${sessionId}/resume`),
  complete: (sessionId, payload = {}) => api.post(`/focus/${sessionId}/complete`, payload),
  cancel: (sessionId) => api.post(`/focus/${sessionId}/cancel`),
  getSessions: (params = {}) => api.get('/focus/sessions', { params }),
  getStats: () => api.get('/focus/stats')
}

export const analyticsApi = {
  getScore: (params = {}) => api.get('/analytics/score', { params }),
  getSummary: (params = {}) => api.get('/analytics/summary', { params })
}

export const activityApi = {
  getHeatmap: (params = {}) => api.get('/activity/heatmap', { params })
}

export const xpApi = {
  getSummary: (params = {}) => api.get('/xp/summary', { params })
}

export const achievementsApi = {
  list: () => api.get('/achievements')
}

export const friendsApi = {
  list: () => api.get('/friends'),
  search: (q) => api.get('/friends/search', { params: { q } }),
  sendRequest: (payload) => api.post('/friends/request', payload),
  accept: (friendshipId) => api.post(`/friends/${friendshipId}/accept`),
  reject: (friendshipId) => api.post(`/friends/${friendshipId}/reject`),
  cancel: (friendshipId) => api.delete(`/friends/${friendshipId}/cancel`),
  remove: (friendshipId) => api.delete(`/friends/${friendshipId}`)
}

export const leaderboardApi = {
  getWeekly: (params = {}) => api.get('/leaderboard', { params })
}

export const subscriptionsApi = {
  getPlans: () => api.get('/subscriptions/plans'),
  getCurrent: () => api.get('/subscriptions/current'),
  getHistory: () => api.get('/subscriptions/history')
}

export const paymentsApi = {
  createOrder: (planCode) => api.post('/payments/order', { planCode }),
  verifyPayment: (payload) => api.post('/payments/verify', payload)
}

export const usersApi = {
  getProfile: () => api.get('/users/profile'),
  exportData: () => api.get('/users/export'),
  updateProfile: (payload) => api.patch('/users/profile', payload),
  deactivateAccount: () => api.post('/users/deactivate'),
  deleteAccount: (payload) => api.post('/users/delete-account', payload)
}

export default api
