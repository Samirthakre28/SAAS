import mongoose from 'mongoose'

const FRIENDSHIP_STATUSES = ['pending', 'accepted', 'rejected', 'blocked']

const friendshipSchema = new mongoose.Schema(
  {
    requesterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'requesterId is required'],
      index: true
    },
    addresseeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'addresseeId is required'],
      index: true
    },
    pairHash: {
      type: String,
      required: [true, 'pairHash is required'],
      unique: true
    },
    status: {
      type: String,
      required: [true, 'Status is required'],
      enum: {
        values: FRIENDSHIP_STATUSES,
        message: '{VALUE} is not a valid friendship status'
      },
      default: 'pending',
      index: true
    },
    blockedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  },
  {
    timestamps: true
  }
)

/**
 * Validation hook:
 * 1. Disallows self-friendship.
 * 2. Generates canonical sorted pairHash (min_id + "_" + max_id) to eliminate reverse-direction duplicates.
 */
friendshipSchema.pre('validate', function () {
  if (this.requesterId && this.addresseeId) {
    if (this.requesterId.toString() === this.addresseeId.toString()) {
      throw new Error('SELF_FRIENDSHIP_PROHIBITED: A student cannot send a friend request to themselves.')
    }
    const id1 = this.requesterId.toString()
    const id2 = this.addresseeId.toString()
    this.pairHash = id1 < id2 ? `${id1}_${id2}` : `${id2}_${id1}`
  }
})

// Unique constraint prevents duplicate or reverse-direction requests between the same pair
friendshipSchema.index({ pairHash: 1 }, { unique: true })

// Query optimization compound indexes for incoming and outgoing requests
friendshipSchema.index({ requesterId: 1, status: 1 })
friendshipSchema.index({ addresseeId: 1, status: 1 })

const Friendship = mongoose.model('Friendship', friendshipSchema)

export default Friendship

