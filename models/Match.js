const mongoose = require('mongoose')

const matchSchema = new mongoose.Schema({
  users: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  pair: { type: String, required: true, unique: true },
  interactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Interaction' },
  context: { type: { type: String }, title: String, image: String },
  status: { type: String, enum: ['active', 'unmatched', 'blocked'], default: 'active' },
  archivedBy: [mongoose.Schema.Types.ObjectId],
  lastMessage: String,
  lastMessageAt: { type: Date, default: Date.now }
}, { timestamps: true })

matchSchema.index({ users: 1 })

module.exports = mongoose.model('Match', matchSchema)
