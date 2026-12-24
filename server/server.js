import app from './src/app.js'
import { connectDB, disconnectDB } from './src/config/db.js'
import { config } from './src/config/env.js'

const startServer = async () => {
  // Connect to database if URI is provided
  await connectDB()

  const server = app.listen(config.port, () => {
    console.log(`🚀 EUPRESIA server running in ${config.env} mode on port ${config.port}`)
    console.log(`📡 Health check available at: http://localhost:${config.port}/api/health`)
  })

  // Graceful shutdown
  let isShuttingDown = false
  const handleExit = async (signal) => {
    if (isShuttingDown) return
    isShuttingDown = true
    console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`)

    const forceTimer = setTimeout(() => {
      console.error('⚠️ Forced shutdown after 10s timeout.')
      process.exit(1)
    }, 10000)
    forceTimer.unref()

    server.close(async () => {
      await disconnectDB()
      clearTimeout(forceTimer)
      console.log('✅ EUPRESIA server closed.')
      process.exit(0)
    })
  }

  process.on('SIGINT', () => handleExit('SIGINT'))
  process.on('SIGTERM', () => handleExit('SIGTERM'))
  process.on('unhandledRejection', (reason) => {
    const msg = reason instanceof Error ? reason.message : 'Unhandled rejection'
    console.error('⚠️ Unhandled promise rejection:', msg)
  })
  process.on('uncaughtException', (err) => {
    console.error('❌ Uncaught exception:', err?.message || 'Unknown error')
    handleExit('uncaughtException')
  })
}

startServer().catch((err) => {
  console.error('❌ Fatal server startup error:', err.message)
  process.exit(1)
})
