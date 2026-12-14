import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { config } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { apiRateLimiter } from './middleware/rateLimiter.js'
import apiRouter from './routes/index.js'

const app = express()

// Trust first reverse proxy (Render / Vercel / Nginx) for accurate IP rate limiting & HTTPS cookies
app.set('trust proxy', 1)

// Security headers
app.use(helmet())

// Cross-Origin Resource Sharing (supports comma-separated CLIENT_URL origins)
const allowedOrigins = String(config.clientUrl || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server / curl / health checks with no Origin header
      if (!origin) return callback(null, true)
      if (allowedOrigins.includes(origin)) return callback(null, true)
      return callback(new Error(`CORS origin not allowed: ${origin}`), false)
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-razorpay-signature']
  })
)

// Request parsing (preserve rawBody buffer for webhook HMAC signature verification)
app.use(
  express.json({
    limit: '10mb',
    verify: (req, res, buf) => {
      req.rawBody = buf
    }
  })
)
app.use(express.urlencoded({ extended: true, limit: '10mb' }))
app.use(cookieParser())

// Rate limiting for API endpoints
app.use('/api', apiRateLimiter)

// API routes
app.use('/api', apiRouter)

// Centralized error handling
app.use(notFoundHandler)
app.use(errorHandler)

export default app
