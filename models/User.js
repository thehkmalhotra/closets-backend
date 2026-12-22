const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
  email: { type: String, unique: true, sparse: true },
  phone: { type: String, unique: true, sparse: true },
  googleId: { type: String, unique: true, sparse: true },
  appleId: { type: String, unique: true, sparse: true },
  status: { type: String, enum: ['active', 'suspended'], default: 'active' },
  plan: { type: String, enum: ['free', 'premium'], default: 'free' },
  connectedMusic: [String],
  musicTokens: { type: { spotify: String, youtube: String, apple: String }, select: false },
  sessions: { type: [{ _id: false, sid: String, expiresAt: Date }], select: false }
}, { timestamps: true })

module.exports = mongoose.model('User', userSchema)
