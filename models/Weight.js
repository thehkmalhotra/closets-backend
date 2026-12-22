const mongoose = require('mongoose')

const weightSchema = new mongoose.Schema({
  name: { type: String, default: 'affinity', unique: true },
  exact: { type: Number, default: 0.4 },
  semantic: { type: Number, default: 0.35 },
  behavioural: { type: Number, default: 0.25 }
})

module.exports = mongoose.model('Weight', weightSchema)
