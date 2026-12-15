import mongoose from 'mongoose'

const FOCUS_MODES = ['pomodoro_25', 'pomodoro_50', 'custom', 'stopwatch']
const FOCUS_STATUSES = ['in_progress', 'completed', 'discarded']
const dateStringRegex = /^\d{4}-\d{2}-\d{2}$/

/**
 * ARCHITECTURAL NOTICE:
 * Schema-level validation provides basic bounds and type safety, but schema validation
 * alone cannot prevent client-side timer manipulation. Authoritative verification of
 * elapsed time and anti-cheat validation MUST be enforced in the server-side focus service
 * during API request processing.
 */
const focusSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
      index: true
    },
    sessionToken: {
      type: String,
      required: [true, 'sessionToken is required for duplicate finish protection'],
      unique: true
    },
    label: {
      type: String,
      required: [true, 'Session label is required'],
      trim: true,
      maxlength: [100, 'Label cannot exceed 100 characters'],
      default: 'Deep Work'
    },
    mode: {
      type: String,
      enum: {
        values: FOCUS_MODES,
        message: '{VALUE} is not a valid focus mode'
      },
      default: 'pomodoro_25'
    },
    startedAt: {
      type: Date,
      required: [true, 'startedAt timestamp is required']
    },
    endedAt: {
      type: Date,
      default: null
    },
    isPaused: {
      type: Boolean,
      default: false
    },
    pausedAt: {
      type: Date,
      default: null
    },
    totalPausedSeconds: {
      type: Number,
      default: 0,
      min: [0, 'totalPausedSeconds cannot be negative']
    },
    // Target duration set by user or preset
    targetDurationSeconds: {
      type: Number,
      required: [true, 'targetDurationSeconds is required'],
      min: [180, 'Minimum session target is 180 seconds (3 minutes)'],
      max: [10800, 'Maximum session target is 10,800 seconds (3 hours)']
    },
    // Duration in seconds
    durationSeconds: {
      type: Number,
      default: 0,
      min: [0, 'Duration cannot be negative'],
      max: [10800, 'Single continuous session cannot exceed 10,800 seconds (3 hours)']
    },
    // Actual elapsed duration in seconds
    actualDurationSeconds: {
      type: Number,
      default: 0,
      min: [0, 'Actual duration cannot be negative'],
      max: [10800, 'Actual duration cannot exceed 10,800 seconds (3 hours)']
    },
    // Convenience field: actual focused time in whole minutes
    actualFocusMinutes: {
      type: Number,
      default: 0,
      min: [0, 'Focus minutes cannot be negative']
    },
    localDate: {
      type: String,
      required: [true, 'localDate is required'],
      match: [dateStringRegex, 'localDate must follow YYYY-MM-DD local format'],
      index: true
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: FOCUS_STATUSES,
        message: '{VALUE} is not a valid session status'
      },
      default: 'in_progress',
      index: true
    },
    // Only sessions with status='completed' and duration >= 180s qualify for productivity scoring
    isValidForScoring: {
      type: Boolean,
      default: false,
      index: true
    }
  },
  {
    timestamps: true
  }
)

// Synchronize actualFocusMinutes with durationSeconds
focusSessionSchema.pre('validate', function () {
  if (this.actualDurationSeconds && !this.durationSeconds) {
    this.durationSeconds = this.actualDurationSeconds
  } else if (this.durationSeconds && !this.actualDurationSeconds) {
    this.actualDurationSeconds = this.durationSeconds
  }

  this.actualFocusMinutes = Math.floor((this.actualDurationSeconds || 0) / 60)

  if (this.status === 'completed' && this.actualDurationSeconds >= 180) {
    this.isValidForScoring = true
  } else {
    this.isValidForScoring = false
  }
})

// Query optimization compound indexes
focusSessionSchema.index({ userId: 1, localDate: 1, status: 1, isValidForScoring: 1 })
focusSessionSchema.index({ userId: 1, createdAt: -1 })

const FocusSession = mongoose.model('FocusSession', focusSessionSchema)

export default FocusSession

