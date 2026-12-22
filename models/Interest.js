const mongoose = require('mongoose')

const interestSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  key: { type: String, required: true },
  label: String,
  source: { type: String, enum: ['declared', 'inferred', 'observed'], required: true },
  strength: { type: Number, default: 0 },
  confidence: { type: Number, default: 0.5 },
  count: { type: Number, default: 0 },
  links: [String],
  lastSeen: { type: Date, default: Date.now }
})

interestSchema.index({ userId: 1, key: 1, source: 1 }, { unique: true })
interestSchema.index({ key: 1, source: 1 })

module.exports = mongoose.model('Interest', interestSchema)
