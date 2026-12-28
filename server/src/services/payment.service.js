import crypto from 'node:crypto'
import { config } from '../config/env.js'
import { isPlatformOwnerUser } from '../config/owner.js'
import { Payment, Subscription, User } from '../models/index.js'
import { runWithOptionalTransaction } from '../utils/dbTransaction.js'
import { AppError } from '../utils/errors.js'
import {
  PAID_PLAN_CODES,
  activatePaidSubscription,
  getPlanConfig,
  getUserEntitlement
} from './subscription.service.js'

const timingSafeEqualHex = (expectedHex, providedHex) => {
  if (typeof expectedHex !== 'string' || typeof providedHex !== 'string') return false
  const expectedBuf = Buffer.from(expectedHex.trim().toLowerCase(), 'utf8')
  const providedBuf = Buffer.from(providedHex.trim().toLowerCase(), 'utf8')
  if (expectedBuf.length === 0 || expectedBuf.length !== providedBuf.length) return false
  return crypto.timingSafeEqual(expectedBuf, providedBuf)
}

export const computeRazorpayPaymentSignature = (orderId, paymentId, keySecret) => {
  return crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex')
}

export const computeRazorpayWebhookSignature = (rawBodyBuffer, webhookSecret) => {
  return crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBodyBuffer)
    .digest('hex')
}

export const createCheckoutOrder = async (userId, { planCode }) => {
  const caller = await User.findById(userId)
    .select('email provider providerSubject providerEmail isEmailVerified isActive')
    .lean()
  if (isPlatformOwnerUser(caller)) {
    throw new AppError(
      'Platform owner already has permanent Lifetime Premium access. No payment is required.',
      400,
      'LIFETIME_PREMIUM_ACTIVE'
    )
  }

  if (!PAID_PLAN_CODES.includes(planCode)) {
    throw new AppError(
      'Invalid planCode. Must be one of: 1_month, 3_month, 6_month',
      400,
      'INVALID_PLAN_CODE'
    )
  }

  const plan = getPlanConfig(planCode)
  const keyId = config.razorpay.keyId
  const keySecret = config.razorpay.keySecret
  const gatewayConfigured = Boolean(keyId && keySecret)

  let razorpayOrderId = ''

  if (gatewayConfigured) {
    const authToken = Buffer.from(`${keyId}:${keySecret}`).toString('base64')
    const receipt = `sos_${userId.toString().slice(-8)}_${Date.now()}`
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authToken}`,
        'Content-Type': 'application/json'
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        amount: plan.amountPaise,
        currency: plan.currency,
        receipt,
        notes: {
          userId: userId.toString(),
          planCode: plan.planCode
        }
      })
    })

    const data = await response.json().catch(() => ({}))
    if (!response.ok || !data?.id) {
      throw new AppError(
        data?.error?.description || 'Failed to create Razorpay checkout order.',
        502,
        'PAYMENT_GATEWAY_ERROR'
      )
    }
    razorpayOrderId = data.id
  } else {
    if (config.env === 'production') {
      throw new AppError(
        'Razorpay credentials are not configured on the server.',
        503,
        'PAYMENT_GATEWAY_NOT_CONFIGURED'
      )
    }
    razorpayOrderId = `order_test_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`
  }

  const payment = await Payment.create({
    userId,
    provider: 'razorpay',
    razorpayOrderId,
    amount: plan.amountPaise,
    currency: plan.currency,
    planCode: plan.planCode,
    status: 'created'
  })

  return {
    orderId: payment.razorpayOrderId,
    amount: payment.amount,
    amountInr: plan.priceInr,
    currency: payment.currency,
    planCode: plan.planCode,
    planName: plan.name,
    durationDays: plan.durationDays,
    gatewayConfigured,
    keyId: gatewayConfigured ? keyId : null,
    mode: gatewayConfigured ? 'razorpay' : 'test_unconfigured'
  }
}

const finalizeCapturedPayment = async ({ paymentId, razorpayPaymentId, razorpaySignature }) => {
  const performCapture = async (session = null) => {
    const sessionOpt = session ? { session } : {}
    // Atomically claim non-captured payment so concurrent verify/webhook calls are idempotent
    let claimed
    try {
      claimed = await Payment.findOneAndUpdate(
        {
          _id: paymentId,
          status: { $in: ['created', 'authorized', 'failed'] }
        },
        {
          $set: {
            status: 'captured',
            razorpayPaymentId,
            razorpaySignature: razorpaySignature || null,
            verifiedAt: new Date(),
            errorReason: null
          }
        },
        { returnDocument: 'after', ...sessionOpt }
      )
    } catch (err) {
      if (err?.code === 11000) {
        throw new AppError(
          'This payment transaction has already been applied to another order.',
          409,
          'DUPLICATE_PAYMENT_ID'
        )
      }
      throw err
    }

    if (!claimed) {
      return { alreadyCaptured: true, subscription: null }
    }

    const sub = await activatePaidSubscription({
      userId: claimed.userId,
      planCode: claimed.planCode,
      paymentDoc: claimed,
      session
    })

    return { alreadyCaptured: false, subscription: sub }
  }

  return await runWithOptionalTransaction(
    (session) => performCapture(session),
    () => performCapture(null)
  )
}

export const verifyCheckoutPayment = async (
  userId,
  { razorpayOrderId, razorpayPaymentId, razorpaySignature }
) => {
  const keySecret = config.razorpay.keySecret
  if (!keySecret) {
    throw new AppError(
      'Razorpay secret key is not configured. Payment verification cannot proceed.',
      503,
      'PAYMENT_GATEWAY_NOT_CONFIGURED'
    )
  }

  const payment = await Payment.findOne({ razorpayOrderId, userId })
  if (!payment) {
    throw new AppError('Payment order not found for this account', 404, 'PAYMENT_ORDER_NOT_FOUND')
  }

  const plan = getPlanConfig(payment.planCode)
  if (!plan || payment.amount !== plan.amountPaise || payment.currency !== plan.currency) {
    throw new AppError('Order amount or currency mismatch', 400, 'PAYMENT_AMOUNT_MISMATCH')
  }

  const expectedSignature = computeRazorpayPaymentSignature(
    razorpayOrderId,
    razorpayPaymentId,
    keySecret
  )

  if (!timingSafeEqualHex(expectedSignature, razorpaySignature)) {
    await Payment.updateOne(
      { _id: payment._id, status: { $ne: 'captured' } },
      { $set: { status: 'failed', errorReason: 'Invalid payment signature' } }
    )
    throw new AppError('Invalid Razorpay payment signature', 400, 'INVALID_PAYMENT_SIGNATURE')
  }

  if (payment.status === 'captured') {
    const entitlement = await getUserEntitlement(userId)
    return {
      verified: true,
      alreadyCaptured: true,
      orderId: payment.razorpayOrderId,
      paymentId: payment.razorpayPaymentId,
      entitlement
    }
  }

  const { result } = await finalizeCapturedPayment({
    paymentId: payment._id,
    razorpayPaymentId,
    razorpaySignature
  })

  const entitlement = await getUserEntitlement(userId)
  return {
    verified: true,
    alreadyCaptured: result.alreadyCaptured,
    orderId: razorpayOrderId,
    paymentId: razorpayPaymentId,
    entitlement
  }
}

export const processRazorpayWebhook = async ({ rawBody, signature }) => {
  const webhookSecret = config.razorpay.webhookSecret
  if (!webhookSecret) {
    throw new AppError(
      'Razorpay webhook secret is not configured on the server.',
      503,
      'WEBHOOK_NOT_CONFIGURED'
    )
  }

  if (!rawBody || !signature) {
    throw new AppError('Missing webhook payload or signature header', 400, 'INVALID_WEBHOOK')
  }

  const bodyBuf = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody), 'utf8')
  const expectedSignature = computeRazorpayWebhookSignature(bodyBuf, webhookSecret)

  if (!timingSafeEqualHex(expectedSignature, signature)) {
    throw new AppError('Invalid Razorpay webhook signature', 401, 'INVALID_WEBHOOK_SIGNATURE')
  }

  let event
  try {
    event = JSON.parse(bodyBuf.toString('utf8'))
  } catch {
    throw new AppError('Malformed webhook JSON payload', 400, 'INVALID_WEBHOOK_PAYLOAD')
  }

  const eventType = event?.event
  const paymentEntity = event?.payload?.payment?.entity
  const orderEntity = event?.payload?.order?.entity

  const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id
  const razorpayPaymentId = paymentEntity?.id || null

  if (!razorpayOrderId) {
    return { received: true, processed: false, reason: 'No order_id in webhook event' }
  }

  const payment = await Payment.findOne({ razorpayOrderId })
  if (!payment) {
    return { received: true, processed: false, reason: 'Order not found in EUPRESIA' }
  }

  if (eventType === 'payment.captured' || eventType === 'order.paid') {
    const reportedAmount = paymentEntity?.amount ?? orderEntity?.amount
    const reportedCurrency = (paymentEntity?.currency || orderEntity?.currency || '').toUpperCase()

    if (
      reportedAmount !== undefined &&
      (Number(reportedAmount) !== payment.amount || reportedCurrency !== payment.currency)
    ) {
      await Payment.updateOne(
        { _id: payment._id, status: { $ne: 'captured' } },
        { $set: { status: 'failed', errorReason: 'Webhook amount/currency mismatch' } }
      )
      throw new AppError('Webhook amount or currency mismatch', 400, 'PAYMENT_AMOUNT_MISMATCH')
    }

    if (payment.status === 'captured') {
      const existingSub = await Subscription.findOne({ paymentId: payment._id }).lean()
      return {
        received: true,
        processed: true,
        duplicate: true,
        orderId: razorpayOrderId,
        subscriptionId: existingSub?._id?.toString() || null
      }
    }

    const { result } = await finalizeCapturedPayment({
      paymentId: payment._id,
      razorpayPaymentId: razorpayPaymentId || `wh_${Date.now()}`,
      razorpaySignature: signature
    })

    return {
      received: true,
      processed: true,
      duplicate: result.alreadyCaptured,
      orderId: razorpayOrderId,
      subscriptionId: result.subscription?._id?.toString() || null
    }
  }

  if (eventType === 'payment.failed') {
    await Payment.updateOne(
      { _id: payment._id, status: { $ne: 'captured' } },
      {
        $set: {
          status: 'failed',
          razorpayPaymentId,
          errorReason: paymentEntity?.error_description || paymentEntity?.error_reason || 'Payment failed'
        }
      }
    )
    return {
      received: true,
      processed: true,
      status: 'failed',
      orderId: razorpayOrderId
    }
  }

  return { received: true, processed: false, ignoredEvent: eventType }
}

export default {
  computeRazorpayPaymentSignature,
  computeRazorpayWebhookSignature,
  createCheckoutOrder,
  verifyCheckoutPayment,
  processRazorpayWebhook
}
