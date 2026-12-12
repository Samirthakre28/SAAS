import mongoose from 'mongoose'

const TASK_PRIORITIES = ['urgent_important', 'high', 'medium', 'low']
const TASK_CATEGORIES = ['study', 'fitness', 'skills', 'health', 'personal', 'custom']
const TASK_STATUSES = ['pending', 'in_progress', 'completed', 'cancelled']
const dateStringRegex = /^\d{4}-\d{2}-\d{2}$/

const taskSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    goalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Goal',
      default: null,
      index: true
    },
    habitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Habit',
      default: null,
      index: true
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      minlength: [1, 'Task title cannot be empty'],
      maxlength: [180, 'Task title cannot exceed 180 characters']
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters']
    },
    scheduledDate: {
      type: String,
      required: [true, 'scheduledDate is required'],
      match: [dateStringRegex, 'scheduledDate must follow YYYY-MM-DD local format'],
      index: true
    },
    dueTime: {
      type: String,
      default: null,
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'dueTime must be in HH:mm 24-hour format']
    },
    priority: {
      type: String,
      required: [true, 'Priority is required'],
      enum: {
        values: TASK_PRIORITIES,
        message: '{VALUE} is not a valid priority'
      },
      default: 'medium',
      index: true
    },
    category: {
      type: String,
      enum: {
        values: TASK_CATEGORIES,
        message: '{VALUE} is not a valid task category'
      },
      default: 'study'
    },
    estimatedDurationMinutes: {
      type: Number,
      default: 25,
      min: [5, 'Duration must be at least 5 minutes'],
      max: [720, 'Duration cannot exceed 12 hours (720 minutes)']
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: TASK_STATUSES,
        message: '{VALUE} is not a valid task status'
      },
      default: 'pending',
      index: true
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

// Automatically manage completedAt timestamp
taskSchema.pre('save', function () {
  if (this.status === 'completed' && !this.completedAt) {
    this.completedAt = new Date()
  } else if (this.status !== 'completed') {
    this.completedAt = null
  }
})

// Query optimization compound indexes
taskSchema.index({ userId: 1, scheduledDate: 1, status: 1 })
taskSchema.index({ userId: 1, status: 1, priority: 1 })
taskSchema.index({ userId: 1, goalId: 1 })

const Task = mongoose.model('Task', taskSchema)

export default Task

