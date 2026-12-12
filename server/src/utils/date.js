/**
 * Student OS — Timezone-Safe Calendar Date Utilities
 *
 * All habit, task, and activity dates are represented as local calendar dates
 * formatted `YYYY-MM-DD` in the user's configured IANA timezone.
 * These utilities never depend on the server's local timezone.
 */

export const DEFAULT_TIMEZONE = 'Asia/Kolkata'
export const DATE_STRING_REGEX = /^\d{4}-\d{2}-\d{2}$/

/**
 * Validates whether a string is a recognized IANA timezone identifier.
 *
 * @param {string} timeZone
 * @returns {boolean}
 */
export const isValidTimeZone = (timeZone) => {
  if (typeof timeZone !== 'string' || !timeZone.trim()) return false
  try {
    Intl.DateTimeFormat('en-US', { timeZone: timeZone.trim() })
    return true
  } catch {
    return false
  }
}

/**
 * Returns a valid IANA timezone string, falling back safely if invalid.
 *
 * @param {string} [timeZone]
 * @param {string} [fallback]
 * @returns {string}
 */
export const normalizeTimeZone = (timeZone, fallback = DEFAULT_TIMEZONE) => {
  if (isValidTimeZone(timeZone)) return timeZone.trim()
  return isValidTimeZone(fallback) ? fallback.trim() : DEFAULT_TIMEZONE
}

/**
 * Validates that a string is formatted `YYYY-MM-DD` and represents a real calendar date.
 * Rejects impossible dates such as `2026-02-29` (non-leap year) or `2026-04-31`.
 *
 * @param {string} dateStr
 * @returns {boolean}
 */
export const isValidDateString = (dateStr) => {
  if (typeof dateStr !== 'string' || !DATE_STRING_REGEX.test(dateStr)) {
    return false
  }
  const [year, month, day] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(year, month - 1, day))
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  )
}

/**
 * Formats a Date (or timestamp) into a `YYYY-MM-DD` calendar date string
 * in the specified IANA timezone.
 *
 * @param {Date|number|string} [dateInput]
 * @param {string} [timeZone]
 * @returns {string}
 */
export const formatDateInTimeZone = (dateInput = new Date(), timeZone = DEFAULT_TIMEZONE) => {
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput)
  if (Number.isNaN(dt.getTime())) {
    throw new Error('INVALID_DATE_INPUT: Cannot format invalid Date')
  }
  if (!isValidTimeZone(timeZone)) {
    throw new Error(`INVALID_TIMEZONE: "${timeZone}" is not a valid IANA timezone`)
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone.trim(),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(dt)

  const year = parts.find((p) => p.type === 'year')?.value
  const month = parts.find((p) => p.type === 'month')?.value
  const day = parts.find((p) => p.type === 'day')?.value

  return `${year}-${month}-${day}`
}

/**
 * Returns today's `YYYY-MM-DD` date in the user's IANA timezone.
 *
 * @param {string} [timeZone]
 * @param {Date} [now] Optional reference instant for deterministic testing
 * @returns {string}
 */
export const getTodayLocalDate = (timeZone = DEFAULT_TIMEZONE, now = new Date()) => {
  return formatDateInTimeZone(now, timeZone)
}

/**
 * Adds or subtracts whole calendar days from a `YYYY-MM-DD` string using pure UTC arithmetic.
 * Safely handles leap years, month boundaries, and year transitions.
 *
 * @param {string} dateStr
 * @param {number} deltaDays
 * @returns {string}
 */
export const addDaysToDateString = (dateStr, deltaDays) => {
  if (!isValidDateString(dateStr)) {
    throw new Error(`INVALID_DATE_STRING: "${dateStr}" is not a valid YYYY-MM-DD date`)
  }
  if (!Number.isInteger(deltaDays)) {
    throw new Error('INVALID_DELTA_DAYS: deltaDays must be an integer')
  }

  const [year, month, day] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays))

  const y = String(dt.getUTCFullYear()).padStart(4, '0')
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const d = String(dt.getUTCDate()).padStart(2, '0')

  return `${y}-${m}-${d}`
}

/**
 * Returns yesterday's `YYYY-MM-DD` date in the user's IANA timezone.
 *
 * @param {string} [timeZone]
 * @param {Date} [now] Optional reference instant for deterministic testing
 * @returns {string}
 */
export const getYesterdayLocalDate = (timeZone = DEFAULT_TIMEZONE, now = new Date()) => {
  const today = getTodayLocalDate(timeZone, now)
  return addDaysToDateString(today, -1)
}

/**
 * Safely compares two `YYYY-MM-DD` calendar date strings.
 * Returns -1 if dateA < dateB, 0 if equal, 1 if dateA > dateB.
 *
 * @param {string} dateA
 * @param {string} dateB
 * @returns {-1|0|1}
 */
export const compareDateStrings = (dateA, dateB) => {
  if (!isValidDateString(dateA) || !isValidDateString(dateB)) {
    throw new Error('INVALID_DATE_COMPARISON: Both dates must be valid YYYY-MM-DD strings')
  }
  if (dateA < dateB) return -1
  if (dateA > dateB) return 1
  return 0
}

/**
 * Returns the weekday index (0 = Sunday through 6 = Saturday) for a `YYYY-MM-DD` string.
 * Independent of server timezone.
 *
 * @param {string} dateStr
 * @returns {number}
 */
export const getWeekdayFromDateString = (dateStr) => {
  if (!isValidDateString(dateStr)) {
    throw new Error(`INVALID_DATE_STRING: "${dateStr}" is not a valid YYYY-MM-DD date`)
  }
  const [year, month, day] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

/**
 * Generates an inclusive list of `YYYY-MM-DD` strings from startDate to endDate.
 *
 * @param {string} startDate
 * @param {string} endDate
 * @returns {string[]}
 */
export const getDateRange = (startDate, endDate) => {
  if (!isValidDateString(startDate) || !isValidDateString(endDate)) {
    throw new Error('INVALID_DATE_RANGE: startDate and endDate must be valid YYYY-MM-DD strings')
  }
  if (startDate > endDate) return []

  const dates = []
  let cursor = startDate
  while (cursor <= endDate) {
    dates.push(cursor)
    cursor = addDaysToDateString(cursor, 1)
  }
  return dates
}

export default {
  DEFAULT_TIMEZONE,
  DATE_STRING_REGEX,
  isValidTimeZone,
  normalizeTimeZone,
  isValidDateString,
  formatDateInTimeZone,
  getTodayLocalDate,
  addDaysToDateString,
  getYesterdayLocalDate,
  compareDateStrings,
  getWeekdayFromDateString,
  getDateRange
}
