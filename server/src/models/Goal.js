import mongoose from 'mongoose'

const GOAL_CATEGORIES = ['study', 'fitness', 'skills', 'health', 'personal', 'custom']
const GOAL_STATUSES = ['active', 'completed', 'paused', 'archived']
const GOAL_DURATIONS = [30, 90, 180]
const dateStringRegex = /^\d{4}-\d{2}-\d{2}$/

const goalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    title: {
      type: String,
      required: [true, 'Goal title is required'],
      trim: true,
      minlength: [1, 'Goal title cannot be empty'],
      maxlength: [150, 'Goal title cannot exceed 150 characters']
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters']
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: GOAL_CATEGORIES,
        message: '{VALUE} is not a valid goal category'
      },
      default: 'study'
    },
    durationDays: {
      type: Number,
      required: [true, 'Duration in days is required'],
      enum: {
        values: GOAL_DURATIONS,
        message: '{VALUE} is not a supported duration. Must be 30, 90, or 180 days'
      },
      default: 30
    },
    startDate: {
      type: String,
      required: [true, 'Start date is required'],
      match: [dateStringRegex, 'Start date must be formatted YYYY-MM-DD']
    },
    endDate: {
      type: String,
      required: [true, 'End date is required'],
      match: [dateStringRegex, 'End date must be formatted YYYY-MM-DD']
    },
    // Retain legacy deadline field for backward compatibility
    deadline: {
      type: Date,
      default: null,
      index: true
    },
    targetMetric: {
      type: Number,
      required: [true, 'Target metric is required'],
      min: [1, 'Target metric must be at least 1'],
      default: 1
    },
    // Retain legacy targetValue field
    targetValue: {
      type: Number,
      default: 1
    },
    currentMetric: {
      type: Number,
      default: 0,
      min: [0, 'Current metric cannot be negative']
    },
    // Retain legacy currentValue field
    currentValue: {
      type: Number,
      default: 0
    },
    unit: {
      type: String,
      required: [true, 'Unit is required'],
      trim: true,
      lowercase: true,
      default: 'count',
      maxlength: [30, 'Unit cannot exceed 30 characters']
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      lowercase: true,
      trim: true,
      enum: {
        values: GOAL_STATUSES,
        message: '{VALUE} is not a valid goal status'
      },
      default: 'active',
      index: true
    },
    connectedHabits: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Habit'
      }
    ],
    progressPercentage: {
      type: Number,
      default: 0,
      min: [0, 'Progress percentage cannot be negative'],
      max: [100, 'Progress percentage cannot exceed 100%']
    },
    // Retain legacy progress field
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    }
  },
  {
    timestamps: true
  }
)

// Synchronize legacy fields with Student OS primary fields
goalSchema.pre('validate', function () {
  if (this.targetMetric && !this.targetValue) this.targetValue = this.targetMetric
  if (this.targetValue && !this.targetMetric) this.targetMetric = this.targetValue
  if (this.currentMetric !== undefined && this.currentValue === undefined) this.currentValue = this.currentMetric
  if (this.currentValue !== undefined && this.currentMetric === undefined) this.currentMetric = this.currentValue
  if (this.progressPercentage !== undefined && this.progress === undefined) this.progress = this.progressPercentage
  if (this.progress !== undefined && this.progressPercentage === undefined) this.progressPercentage = this.progress
  if (this.endDate && !this.deadline) {
    this.deadline = new Date(`${this.endDate}T23:59:59.999Z`)
  }
})

// Compound query indexes
goalSchema.index({ userId: 1, status: 1 })
goalSchema.index({ userId: 1, category: 1 })

const Goal = mongoose.model('Goal', goalSchema)

export default Goal
