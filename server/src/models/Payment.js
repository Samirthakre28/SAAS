import mongoose from 'mongoose'

const PAYMENT_PROVIDERS = ['razorpay']
const PAYMENT_STATUSES = ['created', 'authorized', 'captured', 'failed', 'refunded']
const PAYMENT_PLAN_CODES = ['1_month', '3_month', '6_month']

const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    provider: {
      type: String,
      required: [true, 'Payment provider is required'],
      enum: {
        values: PAYMENT_PROVIDERS,
        message: '{VALUE} is not a supported payment provider'
      },
      default: 'razorpay'
    },
    razorpayOrderId: {
      type: String,
      required: [true, 'razorpayOrderId is required'],
      unique: true,
      trim: true
    },
    razorpayPaymentId: {
      type: String,
      default: null,
      trim: true
    },
    razorpaySignature: {
      type: String,
      default: null,
      trim: true
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0, 'Amount cannot be negative'] // Amount in smallest currency unit (paise for INR)
    },
    currency: {
      type: String,
      required: [true, 'Currency is required'],
      uppercase: true,
      trim: true,
      default: 'INR'
    },
    planCode: {
      type: String,
      required: [true, 'Plan code is required'],
      enum: {
        values: PAYMENT_PLAN_CODES,
        message: '{VALUE} is not a valid subscription plan code'
      }
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: PAYMENT_STATUSES,
        message: '{VALUE} is not a valid payment status'
      },
      default: 'created',
      index: true
    },
    verifiedAt: {
      type: Date,
      default: null
    },
    errorReason: {
      type: String,
      default: null,
      trim: true
    }
  },
  {
    timestamps: true
  }
)

// Idempotent Provider Indexes
paymentSchema.index({ razorpayOrderId: 1 }, { unique: true })
paymentSchema.index(
  { razorpayPaymentId: 1 },
  {
    unique: true,
    sparse: true,
    partialFilterExpression: { razorpayPaymentId: { $type: 'string' } }
  }
)
paymentSchema.index({ userId: 1, createdAt: -1 })

const Payment = mongoose.model('Payment', paymentSchema)

export default Payment

