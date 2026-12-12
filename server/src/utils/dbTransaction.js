/**
 * Student OS — MongoDB Transaction Capability Helper
 *
 * Detects whether the connected MongoDB deployment supports multi-document
 * ACID transactions (replica set / mongos) vs standalone mongod.
 * Executes `work(session)` inside `session.withTransaction` when supported,
 * or invokes `fallbackWork()` when running on standalone local MongoDB.
 */

import mongoose from 'mongoose'

let cachedSupportsTransactions = null

/**
 * Probes MongoDB server topology to determine if replica-set transactions are supported.
 *
 * @returns {Promise<boolean>}
 */
export const supportsTransactions = async () => {
  if (cachedSupportsTransactions !== null) {
    return cachedSupportsTransactions
  }

  try {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      return false
    }
    const info = await mongoose.connection.db.admin().command({ hello: 1 })
    cachedSupportsTransactions = Boolean(info?.setName || info?.msg === 'isdbgrid')
    return cachedSupportsTransactions
  } catch {
    return false
  }
}

/**
 * Resets cached topology capability (useful in tests or reconnects).
 */
export const resetTransactionCache = () => {
  cachedSupportsTransactions = null
}

/**
 * Runs multi-document work inside a MongoDB transaction when supported,
 * otherwise executes the explicit compensating-rollback fallback.
 *
 * @template T
 * @param {(session: import('mongoose').ClientSession | null) => Promise<T>} transactionalWork
 * @param {() => Promise<T>} fallbackWork
 * @returns {Promise<{ result: T, usedTransaction: boolean }>}
 */
export const runWithOptionalTransaction = async (transactionalWork, fallbackWork) => {
  const canTransact = await supportsTransactions()

  if (!canTransact) {
    const result = await fallbackWork()
    return { result, usedTransaction: false }
  }

  const session = await mongoose.startSession()
  try {
    let txResult
    await session.withTransaction(async () => {
      txResult = await transactionalWork(session)
    })
    return { result: txResult, usedTransaction: true }
  } finally {
    await session.endSession()
  }
}

export default {
  supportsTransactions,
  resetTransactionCache,
  runWithOptionalTransaction
}
