import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { config } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { apiRateLimiter } from './middleware/rateLimiter.js'
import { createCsrfProtection, sanitizeInputs } from './middleware/security.middleware.js'
import apiRouter from './routes/index.js'
import { AppError } from './utils/errors.js'

const app = express()

// Disable framework fingerprinting header
app.disable('x-powered-by')

// Trust first reverse proxy (Render / Vercel / Nginx) for accurate IP rate limiting & HTTPS cookies
app.set('trust proxy', 1)

// Security headers via Helmet
const shouldEnableHsts = config.env === 'production' || process.env.RENDER === 'true'
app.use(
  helmet({
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    hsts: shouldEnableHsts
      ? { maxAge: 31536000, includeSubDomains: true }
      : false
  })
)

// Cross-Origin Resource Sharing (supports comma-separated CLIENT_URL origins, normalized without trailing slashes)
const allowedOrigins = String(config.clientUrl || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean)

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server / curl / health checks with no Origin header
      if (!origin) return callback(null, true)
      if (allowedOrigins.includes(origin)) return callback(null, true)
      return callback(AppError.forbidden(`CORS origin not allowed: ${origin}`, 'CORS_ORIGIN_FORBIDDEN'), false)
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-CSRF-Token',
      'X-Requested-With',
      'x-razorpay-signature'
    ],
    exposedHeaders: ['X-CSRF-Token']
  })
)

// Request parsing with tight payload cap (preserve rawBody buffer for webhook HMAC verification)
app.use(
  express.json({
    limit: '100kb',
    verify: (req, res, buf) => {
      req.rawBody = buf
    }
  })
)
app.use(express.urlencoded({ extended: true, limit: '100kb' }))
app.use(cookieParser())

// Reject MongoDB operator injection / prototype pollution keys & enforce CSRF protection
app.use(sanitizeInputs)
app.use(createCsrfProtection(allowedOrigins))

// Prevent browser/proxy caching of personalized or auth API responses across account switches
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private')
  res.setHeader('Pragma', 'no-cache')
  res.setHeader('Expires', '0')
  res.setHeader('Vary', 'Origin, Cookie')
  next()
})

// Rate limiting for API endpoints (exempt lightweight uptime health probe)
app.use('/api', (req, res, next) => {
  if (req.path === '/health' || req.path === '/health/') {
    return next()
  }
  return apiRateLimiter(req, res, next)
})

// API routes
app.use('/api', apiRouter)

// Centralized error handling
app.use(notFoundHandler)
app.use(errorHandler)

export default app
