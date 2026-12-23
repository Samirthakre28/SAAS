import { OAuth2Client } from 'google-auth-library'
import { config } from '../config/env.js'
import { AppError } from './errors.js'

const ALLOWED_GOOGLE_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com'])
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

let cachedClient = null

/**
 * Returns the shared Google OAuth2Client instance for verifying ID tokens.
 *
 * @returns {OAuth2Client}
 */
export const getGoogleOAuthClient = () => {
  if (!cachedClient) {
    cachedClient = new OAuth2Client(config.google.clientId || undefined)
  }
  return cachedClient
}

/**
 * Verifies a Google Identity Services ID token cryptographically using google-auth-library
 * and asserts issuer, audience, expiration, non-empty subject, and verified email.
 *
 * @param {string} idToken
 * @returns {Promise<{ sub: string, email: string, emailVerified: boolean, name: string, picture: string }>}
 */
export const verifyGoogleIdToken = async (idToken) => {
  const clientId = config.google.clientId
  if (!clientId) {
    throw new AppError(
      'Google Sign-In is not configured on the server.',
      503,
      'GOOGLE_AUTH_NOT_CONFIGURED'
    )
  }

  if (!idToken || typeof idToken !== 'string' || !idToken.trim() || idToken.length > 8192) {
    throw AppError.unauthorized('Invalid Google credential.', 'INVALID_GOOGLE_TOKEN')
  }

  let payload
  try {
    const client = getGoogleOAuthClient()
    const ticket = await client.verifyIdToken({
      idToken: idToken.trim(),
      audience: clientId
    })
    payload = typeof ticket?.getPayload === 'function' ? ticket.getPayload() : null
  } catch (err) {
    if (err instanceof AppError) throw err
    throw AppError.unauthorized('Invalid or expired Google credential.', 'INVALID_GOOGLE_TOKEN')
  }

  if (!payload) {
    throw AppError.unauthorized('Invalid Google credential payload.', 'INVALID_GOOGLE_TOKEN')
  }

  if (!ALLOWED_GOOGLE_ISSUERS.has(payload.iss)) {
    throw AppError.unauthorized('Invalid Google token issuer.', 'INVALID_GOOGLE_ISSUER')
  }

  const audMatches = Array.isArray(payload.aud)
    ? payload.aud.includes(clientId)
    : payload.aud === clientId
  if (!audMatches) {
    throw AppError.unauthorized('Google token audience mismatch.', 'INVALID_GOOGLE_AUDIENCE')
  }

  const nowSec = Math.floor(Date.now() / 1000)
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw AppError.unauthorized('Google credential has expired.', 'EXPIRED_GOOGLE_TOKEN')
  }

  const sub = typeof payload.sub === 'string' ? payload.sub.trim() : ''
  if (!sub) {
    throw AppError.unauthorized('Google credential missing user subject.', 'INVALID_GOOGLE_SUBJECT')
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : ''
  if (!email || !EMAIL_REGEX.test(email)) {
    throw AppError.unauthorized('Google account did not provide a valid email.', 'INVALID_GOOGLE_EMAIL')
  }

  if (payload.email_verified !== true) {
    throw AppError.unauthorized(
      'Your Google account email address is not verified.',
      'GOOGLE_EMAIL_UNVERIFIED'
    )
  }

  const rawPicture = typeof payload.picture === 'string' ? payload.picture.trim() : ''
  const picture =
    rawPicture.startsWith('https://') && rawPicture.length <= 500 ? rawPicture : ''

  return {
    sub,
    email,
    emailVerified: true,
    name: typeof payload.name === 'string' ? payload.name.trim() : '',
    picture
  }
}

export default {
  getGoogleOAuthClient,
  verifyGoogleIdToken
}
