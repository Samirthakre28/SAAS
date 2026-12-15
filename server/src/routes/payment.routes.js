import { Router } from 'express'
import {
  createOrder,
  handleWebhook,
  verifyPayment
} from '../controllers/payment.controller.js'
import { requireAuth } from '../middleware/auth.middleware.js'
import { paymentRateLimiter } from '../middleware/rateLimiter.js'
import {
  validateCreateOrderBody,
  validateVerifyPaymentBody
} from '../validators/payment.validator.js'

const paymentRouter = Router()

// Razorpay server-to-server webhook (verified via rawBody + x-razorpay-signature)
paymentRouter.post('/webhook', handleWebhook)

// Authenticated checkout endpoints
paymentRouter.post('/order', requireAuth, paymentRateLimiter, validateCreateOrderBody, createOrder)
paymentRouter.post('/verify', requireAuth, paymentRateLimiter, validateVerifyPaymentBody, verifyPayment)

export default paymentRouter
