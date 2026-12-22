const mongoose = require('mongoose')

const anonCardSchema = new mongoose.Schema({
  viewerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  entityId: { type: mongoose.Schema.Types.ObjectId, ref: 'Entity', required: true },
  state: { type: String, enum: ['new', 'liked', 'skipped'], default: 'new' }
}, { timestamps: true })

anonCardSchema.index({ viewerId: 1, entityId: 1 }, { unique: true })

module.exports = mongoose.model('AnonCard', anonCardSchema)
