import mongoose from 'mongoose'

const XP_REASONS = [
  'habit_completion',
  'habit_reversal',
  'task_completion',
  'task_reversal',
  'focus_block',
  'streak_7_day',
  'streak_30_day',
  'achievement_unlock',
  'admin_adjustment'
]

const xpLedgerSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    sourceEventId: {
      type: String,
      required: [true, 'sourceEventId is required for idempotency'],
      trim: true
    },
    originalLedgerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'XpLedger',
      default: null
    },
    reason: {
      type: String,
      required: [true, 'Reason is required'],
      enum: {
        values: XP_REASONS,
        message: '{VALUE} is not a valid XP reason'
      },
      index: true
    },
    xpDelta: {
      type: Number,
      required: [true, 'xpDelta is required']
    },
    isReversed: {
      type: Boolean,
      default: false
    },
    reversedAt: {
      type: Date,
      default: null
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    // Append-only ledger: enforce createdAt, disable automatic updatedAt
    timestamps: { createdAt: true, updatedAt: false }
  }
)

/**
 * Model-Level Immutability Safeguards:
 * Disallow in-place modifications to core ledger records (except for setting isReversed flag).
 */
xpLedgerSchema.pre('save', function () {
  if (!this.isNew && this.isModified('xpDelta')) {
    throw new Error('IMMUTABLE_RECORD: xpDelta on XpLedger cannot be edited once created.')
  }
  if (!this.isNew && this.isModified('sourceEventId')) {
    throw new Error('IMMUTABLE_RECORD: sourceEventId on XpLedger cannot be modified.')
  }
})

// Anti-Farming & Anti-Duplicate Reversal Gate
xpLedgerSchema.index({ sourceEventId: 1 }, { unique: true })

// Ensures at most one reversal entry can ever point to a given original award document (ignoring null)
xpLedgerSchema.index(
  { originalLedgerId: 1 },
  { unique: true, partialFilterExpression: { originalLedgerId: { $type: 'objectId' } } }
)

// High-speed aggregation indexes for user XP balance and daily cap verification
xpLedgerSchema.index({ userId: 1, createdAt: 1 })
xpLedgerSchema.index({ userId: 1, reason: 1, createdAt: -1 })

const XpLedger = mongoose.model('XpLedger', xpLedgerSchema)

export default XpLedger

