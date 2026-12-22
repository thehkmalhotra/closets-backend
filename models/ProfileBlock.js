const mongoose = require('mongoose')

const itemSchema = new mongoose.Schema({
  entities: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Entity' }],
  inferredEntities: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Entity' }],
  image: String,
  backImage: String,
  cutout: Boolean,
  x: Number,
  y: Number,
  size: Number,
  turn: Number,
  audio: String,
  mediaKey: String,
  backMediaKey: String,
  prompt: String,
  text: String,
  transcript: String,
  tags: [String],
  source: { type: String, enum: ['camera', 'upload', 'search', 'spotify', 'youtube', 'apple', 'link', 'text'] },
  capturedAt: Date,
  url: String,
  platform: String,
  preview: { title: String, image: String }
}, { timestamps: true })

const blockSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: {
    type: String,
    enum: ['outfit', 'music', 'live', 'movies', 'prompts', 'books', 'places', 'gallery', 'social', 'poke'],
    required: true
  },
  items: [itemSchema],
  visible: { type: Boolean, default: true },
  anonymous: { type: Boolean, default: true },
  status: { type: String, enum: ['active', 'removed'], default: 'active' }
}, { timestamps: true })

blockSchema.index({ userId: 1, type: 1 }, { unique: true })

module.exports = mongoose.model('ProfileBlock', blockSchema)
