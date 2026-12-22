const mongoose = require('mongoose')

const interactionSchema = new mongoose.Schema({
  from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, enum: ['like', 'double_like', 'comment', 'message', 'poke', 'skip'], required: true },
  profileBlockId: mongoose.Schema.Types.ObjectId,
  itemId: mongoose.Schema.Types.ObjectId,
  entityIds: [mongoose.Schema.Types.ObjectId],
  message: String,
  context: { type: { type: String }, title: String, image: String },
  status: { type: String, enum: ['pending', 'matched', 'rejected', 'withdrawn', 'skipped'], default: 'pending' }
}, { timestamps: true })

interactionSchema.index({ to: 1, status: 1 })
interactionSchema.index({ from: 1, status: 1 })

module.exports = mongoose.model('Interaction', interactionSchema)
