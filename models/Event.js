const mongoose = require('mongoose')

const eventSchema = new mongoose.Schema({
  actorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  targetUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', immutable: true },
  profileBlockId: { type: mongoose.Schema.Types.ObjectId, immutable: true },
  itemId: { type: mongoose.Schema.Types.ObjectId, immutable: true },
  entityIds: { type: [mongoose.Schema.Types.ObjectId], immutable: true },
  action: {
    type: String,
    enum: ['like', 'double_like', 'comment', 'message', 'poke', 'skip', 'dwell', 'reveal', 'undo', 'reject', 'match', 'unmatch', 'block', 'report'],
    required: true,
    immutable: true
  },
  mode: { type: String, enum: ['normal', 'incognito'], default: 'normal', immutable: true },
  dwellTime: { type: Number, immutable: true },
  message: { type: String, immutable: true },
  undoOf: { type: String, immutable: true }
}, { timestamps: { createdAt: true, updatedAt: false } })

eventSchema.index({ actorUserId: 1, createdAt: -1 })

module.exports = mongoose.model('Event', eventSchema)
