const mongoose = require('mongoose')

const entitySchema = new mongoose.Schema({
  kind: {
    type: String,
    enum: ['song', 'artist', 'playlist', 'movie', 'book', 'place', 'style', 'food', 'travel', 'topic'],
    required: true
  },
  externalId: { type: String, required: true },
  title: { type: String, required: true },
  creator: String,
  image: String,
  url: String,
  year: String,
  genres: [String],
  address: String,
  coordinates: { type: [Number], default: undefined }
}, { timestamps: true })

entitySchema.index({ kind: 1, externalId: 1 }, { unique: true })

module.exports = mongoose.model('Entity', entitySchema)
