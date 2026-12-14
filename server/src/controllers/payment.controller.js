import {
  createCheckoutOrder,
  processRazorpayWebhook,
  verifyCheckoutPayment
} from '../services/payment.service.js'

export const createOrder = async (req, res, next) => {
  try {
    const order = await createCheckoutOrder(req.user.id, { planCode: req.body.planCode })
    return res.status(201).json({
      success: true,
      data: order
    })
  } catch (error) {
    return next(error)
  }
}

export const verifyPayment = async (req, res, next) => {
  try {
    const result = await verifyCheckoutPayment(req.user.id, req.body)
    return res.status(200).json({
      success: true,
      data: result
    })
  } catch (error) {
    return next(error)
  }
}

export const handleWebhook = async (req, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature']
    const result = await processRazorpayWebhook({
      rawBody: req.rawBody,
      signature: Array.isArray(signature) ? signature[0] : signature
    })
    return res.status(200).json({
      success: true,
      data: result
    })
  } catch (error) {
    return next(error)
  }
}

export default {
  createOrder,
  verifyPayment,
  handleWebhook
}
