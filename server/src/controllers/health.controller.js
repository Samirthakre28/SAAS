import { getDBStatus } from '../config/db.js'

export const getHealth = (req, res) => {
  const dbStatus = getDBStatus()
  res.status(200).json({
    success: true,
    message: 'Student OS API is running',
    database: {
      status: dbStatus.state,
      connected: dbStatus.isConnected
    }
  })
}
