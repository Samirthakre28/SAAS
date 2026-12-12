import mongoose from 'mongoose'

const EVENT_TYPES = [
  'habit_completed',
  'task_completed',
  'focus_completed',
  'goal_completed',
  'streak_milestone_reached'
]
const dateStringRegex = /^\d{4}-\d{2}-\d{2}$/

const activityEventSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    eventType: {
      type: String,
      required: [true, 'Event type is required'],
      enum: {
        values: EVENT_TYPES,
        message: '{VALUE} is not a valid activity event type'
      },
      index: true
    },
    sourceId: {
      type: String,
      required: [true, 'sourceId is required to identify the originating entity'],
      trim: true
    },
    occurredAt: {
      type: Date,
      required: [true, 'occurredAt timestamp is required'],
      default: Date.now,
      index: true
    },
    localDate: {
      type: String,
      required: [true, 'localDate is required'],
      match: [dateStringRegex, 'localDate must follow YYYY-MM-DD local format'],
      index: true
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  },
  {
    timestamps: true
  }
)

// Critical Idempotency Constraint: Prevents duplicate canonical events for the same source entity
activityEventSchema.index({ userId: 1, eventType: 1, sourceId: 1 }, { unique: true })

// Heatmap and Date-level drilldown indexes
activityEventSchema.index({ userId: 1, localDate: 1 })
activityEventSchema.index({ userId: 1, localDate: 1, eventType: 1 })

const ActivityEvent = mongoose.model('ActivityEvent', activityEventSchema)

export default ActivityEvent

