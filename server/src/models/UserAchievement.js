import mongoose from 'mongoose'

const userAchievementSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true
    },
    achievementKey: {
      type: String,
      required: [true, 'achievementKey is required'],
      trim: true
    },
    xpAwarded: {
      type: Number,
      required: [true, 'xpAwarded is required'],
      min: 0
    },
    unlockedAt: {
      type: Date,
      required: [true, 'unlockedAt is required'],
      default: Date.now
    },
    ledgerSourceEventId: {
      type: String,
      default: null,
      trim: true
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

userAchievementSchema.index({ userId: 1, achievementKey: 1 }, { unique: true })
userAchievementSchema.index({ userId: 1, unlockedAt: -1 })

const UserAchievement = mongoose.model('UserAchievement', userAchievementSchema)

export default UserAchievement
