import mongoose from 'mongoose'

const HABIT_LOG_STATUSES = ['completed', 'missed', 'skipped', 'pending']
const dateStringRegex = /^\d{4}-\d{2}-\d{2}$/

/**
 * Normalizes any valid date/timestamp to UTC midnight (00:00:00.000Z)
 * Retained for backward compatibility with existing legacy code.
 */
export const normalizeToUtcMidnight = (val) => {
  if (!val) return val
  const d = new Date(val)
  if (isNaN(d.getTime())) return val
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

/**
 * ARCHITECTURAL RULE / OWNERSHIP VALIDATION:
 * The habitId and userId relationship MUST be validated at the service layer prior to
 * inserting or updating logs (i.e. verifying that Habit.findOne({ _id: habitId, userId }) exists).
 */
const habitLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    habitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Habit',
      required: [true, 'Habit ID is required'],
      index: true
    },
    scheduledDate: {
      type: String,
      required: [true, 'scheduledDate is required'],
      match: [dateStringRegex, 'scheduledDate must follow YYYY-MM-DD local format'],
      index: true
    },
    // Retain legacy date field for backward compatibility
    date: {
      type: Date,
      set: normalizeToUtcMidnight
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: HABIT_LOG_STATUSES,
        message: '{VALUE} is not a valid habit log status'
      },
      default: 'pending',
      index: true
    },
    // Retain legacy completed boolean
    completed: {
      type: Boolean,
      default: false
    },
    actualValue: {
      type: Number,
      default: 0,
      min: [0, 'Actual value cannot be negative'],
      validate: {
        validator: (val) => typeof val === 'number' && Number.isFinite(val) && val >= 0,
        message: 'Actual value must be a finite non-negative number'
      }
    },
    // Retain legacy value field
    value: {
      type: Number,
      default: 0,
      min: [0, 'Value cannot be negative']
    },
    note: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Note cannot exceed 1000 characters']
    },
    completedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
)

// Synchronize legacy fields with Student OS primary fields
habitLogSchema.pre('validate', function () {
  if (this.scheduledDate && !this.date) {
    this.date = new Date(`${this.scheduledDate}T00:00:00.000Z`)
  } else if (this.date && !this.scheduledDate) {
    const d = new Date(this.date)
    this.scheduledDate = d.toISOString().split('T')[0]
  }

  if (this.status === 'completed') {
    this.completed = true
    if (!this.completedAt) this.completedAt = new Date()
  } else {
    this.completed = false
    if (this.status !== 'completed') this.completedAt = null
  }

  if (this.actualValue !== undefined && this.actualValue !== null) {
    this.value = this.actualValue
  } else if (this.value !== undefined && this.value !== null) {
    this.actualValue = this.value
  }
})

// Unique compound index: prevents duplicate daily logs for the same habit on the same local scheduled date
habitLogSchema.index({ habitId: 1, scheduledDate: 1 }, { unique: true })

// High-performance query compound indexes
habitLogSchema.index({ userId: 1, scheduledDate: 1, status: 1 })
habitLogSchema.index({ habitId: 1, scheduledDate: -1 })

const HabitLog = mongoose.model('HabitLog', habitLogSchema)

export default HabitLog
