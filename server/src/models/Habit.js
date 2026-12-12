import mongoose from 'mongoose'

const HABIT_CATEGORIES = ['study', 'fitness', 'skills', 'health', 'personal', 'custom']
const SCHEDULE_TYPES = ['daily', 'weekdays', 'custom_weekly']
const HABIT_STATUSES = ['active', 'paused', 'archived']
const dateStringRegex = /^\d{4}-\d{2}-\d{2}$/

const isValidCalendarDate = (dateStr) => {
  if (!dateStringRegex.test(dateStr)) return false
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  )
}

const habitSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    title: {
      type: String,
      required: [true, 'Habit title is required'],
      trim: true,
      minlength: [1, 'Habit title cannot be empty'],
      maxlength: [120, 'Habit title cannot exceed 120 characters']
    },
    // Retain legacy name field for backward compatibility
    name: {
      type: String,
      trim: true
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters']
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: HABIT_CATEGORIES,
        message: '{VALUE} is not a valid habit category'
      },
      default: 'study'
    },
    scheduleType: {
      type: String,
      required: [true, 'Schedule type is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: SCHEDULE_TYPES,
        message: '{VALUE} is not a valid schedule type'
      },
      default: 'daily'
    },
    // Retain legacy frequency field
    frequency: {
      type: String,
      lowercase: true,
      trim: true,
      default: 'daily'
    },
    selectedWeekdays: {
      type: [Number],
      default: [0, 1, 2, 3, 4, 5, 6],
      validate: {
        validator: (days) =>
          Array.isArray(days) &&
          days.length >= 1 &&
          days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6),
        message: 'selectedWeekdays must be a non-empty array of integers between 0 (Sunday) and 6 (Saturday)'
      }
    },
    // Retain legacy scheduledDays field
    scheduledDays: {
      type: [Number],
      default: [0, 1, 2, 3, 4, 5, 6]
    },
    targetValue: {
      type: Number,
      required: [true, 'Target value is required'],
      min: [1, 'Target value must be at least 1'],
      default: 1,
      validate: {
        validator: function (val) {
          if (typeof val !== 'number' || !Number.isFinite(val) || val < 1) return false
          if (this.targetUnit === 'boolean' && val !== 1) return false
          return true
        },
        message: 'Target value must be a finite number >= 1 (and 1 for boolean habits)'
      }
    },
    // Retain legacy target field
    target: {
      type: Number,
      default: 1
    },
    targetUnit: {
      type: String,
      required: [true, 'Target unit is required'],
      trim: true,
      lowercase: true,
      default: 'boolean',
      maxlength: [30, 'Target unit cannot exceed 30 characters']
    },
    // Retain legacy unit field
    unit: {
      type: String,
      default: 'boolean'
    },
    startDate: {
      type: String,
      required: [true, 'Start date is required'],
      validate: {
        validator: isValidCalendarDate,
        message: 'Start date must be a valid calendar date formatted YYYY-MM-DD'
      }
    },
    endDate: {
      type: String,
      default: null,
      validate: {
        validator: function (val) {
          if (val === null || val === '') return true
          if (!isValidCalendarDate(val)) return false
          if (this.startDate && val < this.startDate) return false
          return true
        },
        message: 'End date must be a valid YYYY-MM-DD calendar date on or after startDate, or null'
      }
    },
    reminderTime: {
      type: String,
      default: null,
      trim: true,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'Reminder time must be in HH:mm 24-hour format']
    },
    // Retain legacy reminder object
    reminder: {
      enabled: {
        type: Boolean,
        default: false
      },
      time: {
        type: String,
        default: null
      }
    },
    icon: {
      type: String,
      default: 'check-circle',
      trim: true
    },
    color: {
      type: String,
      default: '#10B981', // Emerald-500
      trim: true
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: HABIT_STATUSES,
        message: '{VALUE} is not a valid habit status'
      },
      default: 'active',
      index: true
    },
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Goal',
      default: null,
      index: true
    },
    sortOrder: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
)

// Normalize schedule fields, enforce cross-field invariants, and sync legacy fields
habitSchema.pre('validate', function () {
  if (this.title && !this.name) this.name = this.title
  if (this.name && !this.title) this.title = this.name
  if (this.targetValue !== undefined && this.target === undefined) this.target = this.targetValue
  if (this.target !== undefined && this.targetValue === undefined) this.targetValue = this.target
  if (this.targetUnit && !this.unit) this.unit = this.targetUnit
  if (this.unit && !this.targetUnit) this.targetUnit = this.unit

  // Normalize empty string endDate to null
  if (this.endDate === '') {
    this.endDate = null
  }

  // Normalize selectedWeekdays based on scheduleType
  if (this.scheduleType === 'daily') {
    this.selectedWeekdays = [0, 1, 2, 3, 4, 5, 6]
  } else if (this.scheduleType === 'weekdays') {
    this.selectedWeekdays = [1, 2, 3, 4, 5]
  } else if (this.scheduleType === 'custom_weekly' && Array.isArray(this.selectedWeekdays)) {
    const uniqueValid = [...new Set(this.selectedWeekdays)].filter(
      (d) => Number.isInteger(d) && d >= 0 && d <= 6
    )
    if (uniqueValid.length === this.selectedWeekdays.length) {
      this.selectedWeekdays = uniqueValid.sort((a, b) => a - b)
    }
  }

  this.frequency = this.scheduleType
  this.scheduledDays = this.selectedWeekdays

  // Boolean habits always have targetValue = 1
  if (this.targetUnit === 'boolean' && this.targetValue !== 1) {
    this.invalidate('targetValue', 'Boolean habits must have a targetValue of 1')
  }

  // Ensure endDate does not precede startDate
  if (this.endDate && this.startDate && this.endDate < this.startDate) {
    this.invalidate('endDate', 'End date cannot be earlier than start date')
  }

  if (this.reminderTime && !this.reminder?.time) {
    this.reminder = { enabled: true, time: this.reminderTime }
  }
})

// Compound indexes for high-frequency queries
habitSchema.index({ userId: 1, status: 1, sortOrder: 1 })
habitSchema.index({ userId: 1, category: 1 })
habitSchema.index({ userId: 1, goalId: 1 })

const Habit = mongoose.model('Habit', habitSchema)

export default Habit
