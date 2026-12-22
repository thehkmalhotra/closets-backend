const mongoose = require('mongoose')

const unlockSchema = new mongoose.Schema({
  viewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  candidateId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['locked', 'revealed'], default: 'locked' },
  score: Number,
  source: { type: String, default: 'incognito' },
  planUsed: String,
  revealedAt: Date
}, { timestamps: true })

unlockSchema.index({ viewerId: 1, candidateId: 1 }, { unique: true })

module.exports = mongoose.model('Unlock', unlockSchema)
