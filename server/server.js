import app from './src/app.js'
import { connectDB, disconnectDB } from './src/config/db.js'
import { config } from './src/config/env.js'

const startServer = async () => {
  // Connect to database if URI is provided
  await connectDB()

  const server = app.listen(config.port, () => {
    console.log(`🚀 Student OS server running in ${config.env} mode on port ${config.port}`)
    console.log(`📡 Health check available at: http://localhost:${config.port}/api/health`)
  })

  // Graceful shutdown
  const handleExit = async (signal) => {
    console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`)
    await disconnectDB()
    server.close(() => {
      console.log('✅ Student OS server closed.')
      process.exit(0)
    })
  }

  process.on('SIGINT', () => handleExit('SIGINT'))
  process.on('SIGTERM', () => handleExit('SIGTERM'))
}

startServer()
