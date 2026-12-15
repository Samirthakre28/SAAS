import axios from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
})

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

// Request interceptor
api.interceptors.request.use(
  (config) => config,
  (error) => Promise.reject(error)
)

// Response interceptor for consistent error normalization
api.interceptors.response.use(
  (response) => response,
  (error) => {
    error.userMessage = getApiErrorMessage(error)
    return Promise.reject(error)
  }
)

export const authApi = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
  logout: () => api.post('/auth/logout'),
  getMe: () => api.get('/auth/me')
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

export const aiApi = {
  getCoachContext: () => api.get('/ai/coach/context'),
  chatWithCoach: (message) => api.post('/ai/coach/chat', { message })
}

export const usersApi = {
  getProfile: () => api.get('/users/profile'),
  updateProfile: (payload) => api.patch('/users/profile', payload),
  changePassword: (payload) => api.post('/users/change-password', payload),
  deactivateAccount: (password) => api.post('/users/deactivate', { password })
}

export default api
