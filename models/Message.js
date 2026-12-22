const mongoose = require('mongoose')

const messageSchema = new mongoose.Schema({
  matchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true },
  from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, maxlength: 1000 },
  image: String,
  mediaKey: String,
  context: { type: { type: String }, title: String, image: String },
  deliveredAt: Date,
  readAt: Date
}, { timestamps: true })

messageSchema.index({ matchId: 1, createdAt: 1 })

module.exports = mongoose.model('Message', messageSchema)
