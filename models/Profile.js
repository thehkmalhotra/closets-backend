const mongoose = require('mongoose')

const { options, visibility } = require('../utils/options')

const choice = name => ({ type: String, enum: options[name] })

const profileSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  firstName: { type: String, maxlength: 40 },
  lastName: { type: String, maxlength: 40 },
  dateOfBirth: Date,
  gender: choice('gender'),
  genderDetail: { type: String, maxlength: 60 },
  pronouns: [{ type: String, maxlength: 10 }],
  height: { type: Number, min: 90, max: 250 },
  heightUnit: { type: String, enum: ['cm', 'ft'], default: 'cm' },
  ethnicity: [choice('ethnicity')],
  ethnicityDetail: { type: String, maxlength: 60 },
  religion: [choice('religion')],
  sexuality: choice('sexuality'),
  intent: choice('intent'),
  relationshipType: choice('relationshipType'),
  hometown: { type: String, maxlength: 60 },
  job: { type: String, maxlength: 60 },
  city: String,
  location: {
    type: { type: String, enum: ['Point'] },
    coordinates: { type: [Number], default: undefined }
  },
  visibility: Object.fromEntries(Object.entries(visibility).map(([name, value]) => [name, { type: Boolean, default: value }])),
  preferences: {
    interestedIn: { type: [choice('interestedIn')], default: options.interestedIn },
    ageMin: { type: Number, default: 18, min: 18, max: 100 },
    ageMax: { type: Number, default: 60, min: 18, max: 100 },
    maxDistance: { type: Number, default: 40, min: 1, max: 500 },
    intents: [choice('intent')],
    dealbreakers: {
      minHeight: { type: Number, default: 90 },
      maxHeight: { type: Number, default: 250 },
      sexualities: [choice('sexuality')],
      relationshipTypes: [choice('relationshipType')],
      religions: [choice('religion')]
    }
  },
  notifications: {
    likes: { type: Boolean, default: true },
    matches: { type: Boolean, default: true },
    messages: { type: Boolean, default: true },
    unlocks: { type: Boolean, default: true }
  },
  pushToken: { type: String, maxlength: 300 },
  discoverable: { type: Boolean, default: true },
  anonymousDiscovery: { type: Boolean, default: true },
  completeness: { type: Number, default: 0 },
  discoveryActive: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'review', 'suspended'], default: 'active' },
  lastActive: { type: Date, default: Date.now }
}, { timestamps: true })

profileSchema.index({ location: '2dsphere' })

module.exports = mongoose.model('Profile', profileSchema)
