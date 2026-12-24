import mongoose from 'mongoose'
import { config } from './env.js'

/**
 * Mask sensitive credentials from MongoDB connection URI for safe logging.
 * @param {string} uri
 * @returns {string}
 */
export const maskMongoUri = (uri) => {
  if (!uri || typeof uri !== 'string') return ''
  try {
    return uri.replace(/\/\/([^:]+):([^@]+)@/, '//$1:****@')
  } catch {
    return '***masked-uri***'
  }
}

/**
 * Get current database connection status.
 * @returns {object}
 */
export const getDBStatus = () => {
  const readyStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  }

  const readyState = mongoose.connection.readyState
  return {
    isConnected: readyState === 1,
    readyState,
    state: readyStates[readyState] || 'unknown',
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null
  }
}

let isConnecting = false

/**
 * Establish reusable connection to MongoDB.
 * Does not exit process on failure so server stays responsive and health endpoint reports status.
 * @returns {Promise<mongoose.Connection|null>}
 */
export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    console.log(`ℹ️  MongoDB already connected to: ${mongoose.connection.host}/${mongoose.connection.name}`)
    return mongoose.connection
  }

  if (isConnecting || mongoose.connection.readyState === 2) {
    console.log('⏳ MongoDB connection already in progress...')
    return null
  }

  if (!config.mongoUri || !config.mongoUri.trim()) {
    console.warn('⚠️  MONGO_URI is not defined. Running without active database connection.')
    console.warn('👉 Please configure MONGO_URI in your server/.env file.')
    return null
  }

  try {
    isConnecting = true
    const masked = maskMongoUri(config.mongoUri)
    console.log(`🔌 Connecting to MongoDB at ${masked}...`)

    const conn = await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      maxPoolSize: 25,
      minPoolSize: config.env === 'production' ? 2 : 0,
      autoIndex: config.env !== 'production'
    })

    console.log(`✅ MongoDB connected successfully: ${conn.connection.host}/${conn.connection.name}`)
    return conn.connection
  } catch (error) {
    // Sanitize any potential credentials from error message
    const sanitizedMsg = maskMongoUri(error.message)
    console.error(`❌ MongoDB connection error: ${sanitizedMsg}`)
    return null
  } finally {
    isConnecting = false
  }
}

/**
 * Gracefully disconnect from MongoDB.
 * @returns {Promise<void>}
 */
export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    try {
      await mongoose.disconnect()
      console.log('✅ MongoDB connection closed gracefully.')
    } catch (error) {
      console.error(`❌ Error closing MongoDB connection: ${error.message}`)
    }
  }
}

// Connection lifecycle event listeners
mongoose.connection.on('disconnected', () => {
  console.warn('⚠️  MongoDB connection lost / disconnected.')
})

mongoose.connection.on('error', (err) => {
  console.error(`❌ MongoDB runtime connection error: ${maskMongoUri(err.message)}`)
})

export default connectDB
