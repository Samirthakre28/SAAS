import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Load .env from current working directory or fallback to server/.env
dotenv.config()
if (!process.env.MONGO_URI && !process.env.JWT_SECRET) {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') })
}

const env = process.env.NODE_ENV || 'development'
const isProduction = env === 'production'

// Validate and sanitize JWT_SECRET (Never fallback to empty string)
const rawJwtSecret = process.env.JWT_SECRET ? process.env.JWT_SECRET.trim() : null
if (!rawJwtSecret) {
  if (isProduction) {
    throw new Error('FATAL CONFIG ERROR: JWT_SECRET environment variable is required in production.')
  } else {
    console.warn('⚠️  CONFIG WARNING: JWT_SECRET is not set. Authentication routines will require a valid secret.')
  }
}

// Validate MONGO_URI
const rawMongoUri = process.env.MONGO_URI ? process.env.MONGO_URI.trim() : null
if (!rawMongoUri) {
  if (isProduction) {
    throw new Error('FATAL CONFIG ERROR: MONGO_URI environment variable is required in production.')
  } else {
    console.warn('⚠️  CONFIG WARNING: MONGO_URI is not set. Server running without an active database connection.')
  }
}

export const config = {
  env,
  port: parseInt(process.env.PORT, 10) || 5000,
  mongoUri: rawMongoUri || '',
  jwtSecret: rawJwtSecret, // null if missing, never empty string
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID ? process.env.RAZORPAY_KEY_ID.trim() : '',
    keySecret: process.env.RAZORPAY_KEY_SECRET ? process.env.RAZORPAY_KEY_SECRET.trim() : '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ? process.env.RAZORPAY_WEBHOOK_SECRET.trim() : ''
  },
  ai: {
    provider: process.env.AI_PROVIDER ? process.env.AI_PROVIDER.trim().toLowerCase() : 'gemini',
    apiKey: process.env.AI_API_KEY
      ? process.env.AI_API_KEY.trim()
      : process.env.GEMINI_API_KEY
      ? process.env.GEMINI_API_KEY.trim()
      : process.env.OPENAI_API_KEY
      ? process.env.OPENAI_API_KEY.trim()
      : '',
    model: process.env.AI_MODEL ? process.env.AI_MODEL.trim() : 'gemini-2.0-flash'
  }
}

/**
 * Validates that critical authentication configuration is present before running auth routines.
 * Throws a sanitized configuration error if JWT_SECRET is missing.
 * Never prints secret values.
 */
export const validateAuthConfig = () => {
  if (!config.jwtSecret) {
    throw new Error('AUTH_CONFIGURATION_ERROR: JWT_SECRET must be configured in environment variables before authentication can be initialized.')
  }
}

export default config
