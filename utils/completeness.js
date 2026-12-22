const Profile = require('../models/Profile')
const ProfileBlock = require('../models/ProfileBlock')
const { getAge } = require('./helpers')

const blockPoints = { outfit: 12, music: 12, movies: 12, books: 12, prompts: 12, places: 8, live: 8, gallery: 6, poke: 4, social: 4 }

async function updateCompleteness(userId) {
  const profile = await Profile.findOne({ userId })
  const blocks = await ProfileBlock.find({ userId, status: 'active' })
  const filled = blocks.filter(block => block.items.length > 0).map(block => block.type)

  const missing = []
  if (!profile.firstName) missing.push('name')
  if (!profile.dateOfBirth || getAge(profile.dateOfBirth) < 18) missing.push('birthday')
  if (!profile.gender) missing.push('gender')
  if (!profile.location?.coordinates) missing.push('location')
  if (!profile.preferences.interestedIn.length) missing.push('dating preferences')

  let score = missing.length ? 0 : 30
  for (const field of ['height', 'intent', 'sexuality', 'job']) if (profile[field]) score += 2
  for (const type of filled) score += blockPoints[type]
  score = Math.min(score, 100)

  const suggestions = Object.keys(blockPoints).filter(type => !filled.includes(type)).slice(0, 3)
  profile.completeness = score
  profile.discoveryActive = missing.length === 0 && (profile.discoveryActive || score >= 50)
  await profile.save()
  return { score, missing, suggestions, needed: 50, active: profile.discoveryActive }
}

module.exports = updateCompleteness
