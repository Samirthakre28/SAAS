import { getDBStatus } from '../config/db.js'

export const getHealth = (req, res) => {
  const dbStatus = getDBStatus()
  res.status(200).json({
    success: true,
    message: 'EUPRESIA API is running',
    database: {
      status: dbStatus.state,
      connected: dbStatus.isConnected
    }
  })
}

export const getReadiness = (req, res) => {
  const dbStatus = getDBStatus()
  const ready = dbStatus.isConnected
  res.status(ready ? 200 : 503).json({
    success: ready,
    message: ready ? 'EUPRESIA API is ready' : 'EUPRESIA API is not ready (database disconnected)',
    database: {
      status: dbStatus.state,
      connected: dbStatus.isConnected
    }
  })
}
