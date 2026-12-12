import mongoose from 'mongoose'

const periodKeyRegex = /^\d{4}-\d{2}$/

const aiUsageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    periodKey: {
      type: String,
      required: [true, 'periodKey (YYYY-MM) is required'],
      match: [periodKeyRegex, 'periodKey must follow YYYY-MM format'],
      index: true
    },
    requestCount: {
      type: Number,
      default: 0,
      min: [0, 'Request count cannot be negative']
    },
    tokenEstimate: {
      type: Number,
      default: 0,
      min: [0, 'Token estimate cannot be negative']
    },
    promptTokens: {
      type: Number,
      default: 0,
      min: [0, 'Prompt tokens cannot be negative']
    },
    completionTokens: {
      type: Number,
      default: 0,
      min: [0, 'Completion tokens cannot be negative']
    },
    lastRequestAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
)

// Automatically sync tokenEstimate with promptTokens + completionTokens
aiUsageSchema.pre('validate', function () {
  if (this.promptTokens !== undefined || this.completionTokens !== undefined) {
    this.tokenEstimate = (this.promptTokens || 0) + (this.completionTokens || 0)
  }
})

// Unique compound index: strictly one usage record per student per calendar month
aiUsageSchema.index({ userId: 1, periodKey: 1 }, { unique: true })

const AiUsage = mongoose.model('AiUsage', aiUsageSchema)

export default AiUsage

