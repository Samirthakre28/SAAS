import mongoose from 'mongoose'
import { comparePassword } from '../utils/password.js'

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const usernameRegex = /^[a-z0-9_]{3,24}$/

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [24, 'Username cannot exceed 24 characters'],
      match: [usernameRegex, 'Username can only contain lowercase alphanumeric characters and underscores']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      unique: true,
      index: true,
      match: [emailRegex, 'Please provide a valid email address']
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false
    },
    displayName: {
      type: String,
      required: [true, 'Display name is required'],
      trim: true,
      minlength: [2, 'Display name must be at least 2 characters long'],
      maxlength: [50, 'Display name cannot exceed 50 characters']
    },
    // Retain legacy name field for backward compatibility
    name: {
      type: String,
      trim: true
    },
    avatarUrl: {
      type: String,
      default: '',
      trim: true
    },
    // Retain legacy avatar field for backward compatibility
    avatar: {
      type: String,
      default: '',
      trim: true
    },
    bio: {
      type: String,
      default: '',
      trim: true,
      maxlength: [200, 'Bio cannot exceed 200 characters']
    },
    institution: {
      type: String,
      default: '',
      trim: true,
      maxlength: [100, 'Institution name cannot exceed 100 characters']
    },
    degree: {
      type: String,
      default: '',
      trim: true,
      maxlength: [100, 'Degree name cannot exceed 100 characters']
    },
    academicYear: {
      type: String,
      default: '',
      trim: true,
      maxlength: [50, 'Academic year cannot exceed 50 characters']
    },
    timezone: {
      type: String,
      required: [true, 'Timezone is required'],
      default: 'Asia/Kolkata', // India-first primary market default
      trim: true
    },
    role: {
      type: String,
      enum: {
        values: ['student', 'admin'],
        message: '{VALUE} is not a valid role'
      },
      default: 'student',
      required: true
    },
    visibility: {
      type: String,
      enum: {
        values: ['private', 'friends', 'public'],
        message: '{VALUE} is not a valid visibility setting'
      },
      default: 'private',
      required: true
    },
    preferences: {
      focusAreas: {
        type: [String],
        enum: {
          values: ['academics', 'coding', 'fitness', 'growth', 'health'],
          message: '{VALUE} is not a valid focus area'
        },
        default: ['academics']
      },
      theme: {
        type: String,
        enum: {
          values: ['light', 'dark', 'system'],
          message: '{VALUE} is not a valid theme preference'
        },
        default: 'dark',
        lowercase: true,
        trim: true
      },
      weekStartsOn: {
        type: String,
        enum: {
          values: ['monday', 'sunday'],
          message: '{VALUE} is not a valid weekStartsOn value'
        },
        default: 'monday',
        lowercase: true,
        trim: true
      },
      leaderboardOptIn: {
        type: Boolean,
        default: true
      },
      notificationsEnabled: {
        type: Boolean,
        default: true
      }
    },
    // Strictly an unauthoritative read cache. Active validity dates in Subscription collection determine true entitlement.
    subscriptionStatus: {
      type: String,
      enum: {
        values: ['free', 'premium', 'grace_period'],
        message: '{VALUE} is not a valid subscription status'
      },
      default: 'free',
      required: true
    },
    currentSubscriptionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
      default: null
    },
    // Retain legacy subscription ref
    subscription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
      default: null,
      index: true
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true
    },
    isEmailVerified: {
      type: Boolean,
      default: false
    },
    onboardingCompleted: {
      type: Boolean,
      default: false
    },
    emailVerificationTokenHash: {
      type: String,
      default: null,
      select: false
    },
    emailVerificationExpiresAt: {
      type: Date,
      default: null,
      select: false
    },
    passwordResetTokenHash: {
      type: String,
      default: null,
      select: false
    },
    passwordResetExpiresAt: {
      type: Date,
      default: null,
      select: false
    },
    tokenVersion: {
      type: Number,
      default: 0
    },
    passwordChangedAt: {
      type: Date,
      default: null
    },
    deletionRequestedAt: {
      type: Date,
      default: null
    },
    scheduledDeletionAt: {
      type: Date,
      default: null
    },
    lastLoginAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
)

// Sync name with displayName if not provided
userSchema.pre('validate', function () {
  if (this.displayName && !this.name) {
    this.name = this.displayName
  } else if (this.name && !this.displayName) {
    this.displayName = this.name
  }
  if (this.avatarUrl && !this.avatar) {
    this.avatar = this.avatarUrl
  } else if (this.avatar && !this.avatarUrl) {
    this.avatarUrl = this.avatar
  }
})

// Compound index for leaderboard ranking candidate filtering
userSchema.index({ subscriptionStatus: 1, 'preferences.leaderboardOptIn': 1 })

// Ensure passwordHash and internal security fields are never leaked in JSON transforms
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.passwordHash
    delete ret.passwordResetTokenHash
    delete ret.passwordResetExpiresAt
    delete ret.emailVerificationTokenHash
    delete ret.emailVerificationExpiresAt
    delete ret.__v
    return ret
  }
})

// Compare candidate password with user's passwordHash
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.passwordHash) return false
  return comparePassword(candidatePassword, this.passwordHash)
}

const User = mongoose.model('User', userSchema)

export default User
