const mongoose = require('mongoose')

const reportSchema = new mongoose.Schema({
  type: { type: String, enum: ['report', 'support'], required: true },
  from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  about: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reason: { type: String, required: true, maxlength: 100 },
  details: { type: String, maxlength: 2000 },
  status: { type: String, enum: ['open', 'closed'], default: 'open' }
}, { timestamps: true })

module.exports = mongoose.model('Report', reportSchema)
