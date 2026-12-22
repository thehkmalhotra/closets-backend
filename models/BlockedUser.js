const mongoose = require('mongoose')

const blockedUserSchema = new mongoose.Schema({
  from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true })

blockedUserSchema.index({ from: 1, to: 1 }, { unique: true })

module.exports = mongoose.model('BlockedUser', blockedUserSchema)
