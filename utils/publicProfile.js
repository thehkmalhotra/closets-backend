const ProfileBlock = require('../models/ProfileBlock')
const { getAge, distanceKm } = require('./helpers')

function smallProfile(profile) {
  return { userId: profile.userId, firstName: profile.firstName, age: getAge(profile.dateOfBirth) }
}

function cleanBlock(block) {
  return {
    _id: block._id,
    type: block.type,
    items: block.items.map(item => ({
      _id: item._id,
      image: item.image,
      audio: item.audio,
      prompt: item.prompt,
      text: item.text,
      transcript: item.transcript,
      tags: item.tags,
      url: item.url,
      platform: item.platform,
      preview: item.preview,
      capturedAt: item.capturedAt,
      entities: item.entities.map(({ _id, kind, title, creator, image, year, genres }) => ({ _id, kind, title, creator, image, year, genres }))
    }))
  }
}

async function publicProfile(profile, viewer) {
  const person = { ...smallProfile(profile), gender: profile.gender }
  for (const field of ['lastName', 'pronouns', 'height', 'ethnicity', 'sexuality', 'intent', 'job', 'city']) {
    if (profile.visibility[field]) person[field] = profile[field]
  }
  if (profile.visibility.city && viewer?.location?.coordinates && profile.location?.coordinates) {
    person.distance = Math.max(1, Math.round(distanceKm(viewer.location.coordinates, profile.location.coordinates)))
  }
  const blocks = await ProfileBlock.find({ userId: profile.userId, visible: true, status: 'active', 'items.0': { $exists: true } }).populate('items.entities')
  person.blocks = blocks.map(cleanBlock)
  return person
}

module.exports = { publicProfile, smallProfile }
