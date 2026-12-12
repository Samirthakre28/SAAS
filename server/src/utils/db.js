import { connectDB, disconnectDB, getDBStatus, maskMongoUri } from '../config/db.js'

/**
 * Database utility helper functions
 */
export const dbUtil = {
  connect: connectDB,
  disconnect: disconnectDB,
  getStatus: getDBStatus,
  maskUri: maskMongoUri
}

export { connectDB, disconnectDB, getDBStatus, maskMongoUri }
export default dbUtil
