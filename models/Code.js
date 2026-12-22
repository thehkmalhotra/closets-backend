const mongoose = require('mongoose')

const codeSchema = new mongoose.Schema({
  contact: { type: String, required: true, unique: true },
  code: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now, expires: 600 }
})

module.exports = mongoose.model('Code', codeSchema)
