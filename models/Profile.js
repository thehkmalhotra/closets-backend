const mongoose = require('mongoose')

const genders = ['Man', 'Woman', 'Nonbinary']
const sexualities = ['Straight', 'Gay', 'Lesbian', 'Bisexual', 'Pansexual', 'Asexual', 'Queer']
const intents = ['Long-term', 'Short-term', 'Open to anything', 'Friends first']

const profileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  firstName: { type: String, maxlength: 40 },
  lastName: { type: String, maxlength: 40 },
  dateOfBirth: Date,
  gender: { type: String, enum: genders },
  pronouns: [{ type: String, maxlength: 10 }],
  height: { type: Number, min: 120, max: 230 },
  ethnicity: { type: String, maxlength: 40 },
  sexuality: { type: String, enum: sexualities },
  intent: { type: String, enum: intents },
  job: { type: String, maxlength: 60 },
  city: String,
  location: {
    type: { type: String, enum: ['Point'] },
    coordinates: { type: [Number], default: undefined }
  },
  visibility: {
    lastName: { type: Boolean, default: false },
    pronouns: { type: Boolean, default: true },
    height: { type: Boolean, default: true },
    ethnicity: { type: Boolean, default: false },
    sexuality: { type: Boolean, default: true },
    intent: { type: Boolean, default: true },
    job: { type: Boolean, default: true },
    city: { type: Boolean, default: true }
  },
  preferences: {
    interestedIn: { type: [{ type: String, enum: genders }], default: genders },
    ageMin: { type: Number, default: 18, min: 18, max: 100 },
    ageMax: { type: Number, default: 60, min: 18, max: 100 },
    maxDistance: { type: Number, default: 40, min: 1, max: 500 },
    intents: [{ type: String, enum: intents }],
    dealbreakers: {
      minHeight: { type: Number, default: 120 },
      maxHeight: { type: Number, default: 230 },
      sexualities: [{ type: String, enum: sexualities }]
    }
  },
  notifications: {
    likes: { type: Boolean, default: true },
    matches: { type: Boolean, default: true },
    messages: { type: Boolean, default: true },
    unlocks: { type: Boolean, default: true }
  },
  discoverable: { type: Boolean, default: true },
  anonymousDiscovery: { type: Boolean, default: true },
  completeness: { type: Number, default: 0 },
  discoveryActive: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'review', 'suspended'], default: 'active' },
  lastActive: { type: Date, default: Date.now }
}, { timestamps: true })

profileSchema.index({ location: '2dsphere' })

module.exports = mongoose.model('Profile', profileSchema)
