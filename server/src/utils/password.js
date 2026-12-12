import bcrypt from 'bcryptjs'

export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_BYTES = 72
export const BCRYPT_SALT_ROUNDS = 10

/**
 * Validates password length and byte length.
 * Bcrypt truncates passwords after 72 bytes. Enforcing maximum byte length
 * prevents silent truncation vulnerabilities and Denial-of-Service attacks.
 *
 * @param {string} password
 * @returns {{ isValid: boolean, error: string | null }}
 */
export const validatePassword = (password) => {
  if (typeof password !== 'string') {
    return { isValid: false, error: 'Password must be a string' }
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      isValid: false,
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`
    }
  }

  const byteLength = Buffer.byteLength(password, 'utf8')
  if (byteLength > MAX_PASSWORD_BYTES) {
    return {
      isValid: false,
      error: `Password exceeds maximum allowable length of ${MAX_PASSWORD_BYTES} bytes`
    }
  }

  return { isValid: true, error: null }
}

/**
 * Checks if a given string matches the standard bcrypt hash format.
 *
 * @param {string} str
 * @returns {boolean}
 */
export const isBcryptHash = (str) => {
  if (typeof str !== 'string') return false
  return /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(str)
}

/**
 * Securely hashes a plaintext password.
 * Throws an error if the password does not meet security criteria or is already hashed.
 *
 * @param {string} password
 * @returns {Promise<string>}
 */
export const hashPassword = async (password) => {
  const { isValid, error } = validatePassword(password)
  if (!isValid) {
    throw new Error(`PASSWORD_VALIDATION_ERROR: ${error}`)
  }

  if (isBcryptHash(password)) {
    throw new Error('SECURITY_ERROR: Cannot re-hash an existing bcrypt hash')
  }

  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS)
}

/**
 * Compares a candidate plaintext password with a bcrypt password hash.
 * Returns false if candidate or hash is invalid or missing, without leaking timing information.
 *
 * @param {string} candidatePassword
 * @param {string} hash
 * @returns {Promise<boolean>}
 */
export const comparePassword = async (candidatePassword, hash) => {
  if (!candidatePassword || !hash || typeof candidatePassword !== 'string' || typeof hash !== 'string') {
    return false
  }

  const { isValid } = validatePassword(candidatePassword)
  if (!isValid) {
    return false
  }

  try {
    return await bcrypt.compare(candidatePassword, hash)
  } catch {
    return false
  }
}

export default {
  MIN_PASSWORD_LENGTH,
  MAX_PASSWORD_BYTES,
  BCRYPT_SALT_ROUNDS,
  validatePassword,
  isBcryptHash,
  hashPassword,
  comparePassword
}

