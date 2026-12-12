import mongoose from 'mongoose'

const SUBSCRIPTION_PLANS = ['free', '1_month', '3_month', '6_month']
const SUBSCRIPTION_STATUSES = ['active', 'expired', 'cancelled', 'overridden_by_admin', 'pending', 'failed']

const subscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    planCode: {
      type: String,
      required: [true, 'Plan code is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: SUBSCRIPTION_PLANS,
        message: '{VALUE} is not a valid subscription plan code'
      },
      default: 'free'
    },
    // Retain legacy plan field
    plan: {
      type: String,
      lowercase: true,
      trim: true,
      default: 'free'
    },
    pricePaid: {
      type: Number,
      required: [true, 'Price paid is required'],
      min: [0, 'Price cannot be negative'],
      default: 0
    },
    // Retain legacy price field
    price: {
      type: Number,
      default: 0
    },
    currency: {
      type: String,
      required: [true, 'Currency is required'],
      uppercase: true,
      trim: true,
      default: 'INR'
    },
    durationDays: {
      type: Number,
      required: [true, 'Duration in days is required'],
      enum: {
        values: [0, 30, 90, 180],
        message: '{VALUE} is not a valid prepaid duration (must be 0, 30, 90, or 180 days)'
      },
      default: 0
    },
    // Retain legacy durationMonths field
    durationMonths: {
      type: Number,
      default: 0
    },
    startsAt: {
      type: Date,
      default: Date.now,
      required: [true, 'Start date is required']
    },
    // Retain legacy startDate field
    startDate: {
      type: Date,
      default: Date.now
    },
    endsAt: {
      type: Date,
      required: [true, 'End date is required'],
      index: true
    },
    // Retain legacy expiryDate field
    expiryDate: {
      type: Date,
      index: true
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: SUBSCRIPTION_STATUSES,
        message: '{VALUE} is not a valid subscription status'
      },
      default: 'active',
      index: true
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null
    },
    paymentProvider: {
      type: String,
      default: 'razorpay',
      trim: true,
      lowercase: true
    },
    orderId: {
      type: String,
      default: null,
      trim: true
    },
    transactionId: {
      type: String,
      default: null,
      trim: true
    },
    autoRenew: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
)

// Synchronize legacy fields with Student OS primary fields
subscriptionSchema.pre('validate', function () {
  if (this.planCode && !this.plan) this.plan = this.planCode
  if (this.plan && !this.planCode) this.planCode = this.plan
  if (this.pricePaid !== undefined && this.price === undefined) this.price = this.pricePaid
  if (this.price !== undefined && this.pricePaid === undefined) this.pricePaid = this.price
  if (this.startsAt && !this.startDate) this.startDate = this.startsAt
  if (this.startDate && !this.startsAt) this.startsAt = this.startDate
  if (this.endsAt && !this.expiryDate) this.expiryDate = this.endsAt
  if (this.expiryDate && !this.endsAt) this.endsAt = this.expiryDate

  // Default endsAt for free plan or calculate from durationDays if not specified
  if (!this.endsAt) {
    if (this.durationDays === 0) {
      // Free tier never expires
      const farFuture = new Date()
      farFuture.setFullYear(farFuture.getFullYear() + 100)
      this.endsAt = farFuture
      this.expiryDate = farFuture
    } else {
      const start = this.startsAt ? new Date(this.startsAt) : new Date()
      const end = new Date(start.getTime() + this.durationDays * 24 * 60 * 60 * 1000)
      this.endsAt = end
      this.expiryDate = end
    }
  }
})

// Compound query index for checking active subscriptions per user
subscriptionSchema.index({ userId: 1, status: 1, endsAt: -1 })
subscriptionSchema.index({ status: 1, endsAt: 1 })

const Subscription = mongoose.model('Subscription', subscriptionSchema)

export default Subscription
