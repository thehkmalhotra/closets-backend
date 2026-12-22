const mongoose = require('mongoose')

const affinitySchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  candidateId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  exact: Number,
  semantic: Number,
  behavioural: Number,
  score: Number
}, { timestamps: true })

affinitySchema.index({ userId: 1, candidateId: 1 }, { unique: true })

module.exports = mongoose.model('Affinity', affinitySchema)
