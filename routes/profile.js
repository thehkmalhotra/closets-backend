const router = require('express').Router()
const Profile = require('../models/Profile')
const ProfileBlock = require('../models/ProfileBlock')
const Match = require('../models/Match')
const Unlock = require('../models/Unlock')
const Interaction = require('../models/Interaction')
const updateCompleteness = require('../utils/completeness')
const { publicProfile } = require('../utils/publicProfile')
const { canConnect, getRestrictedIds } = require('../utils/candidates')
const { findAddress, findCity } = require('../utils/search')
const { fail, cleanText, getAge } = require('../utils/helpers')

router.get('/', async (req, res) => {
  const completeness = await updateCompleteness(req.userId)
  const profile = await Profile.findOne({ userId: req.userId })
  const blocks = await ProfileBlock.find({ userId: req.userId }).select('-items.mediaKey').populate('items.entities items.inferredEntities')
  res.json({ profile, age: getAge(profile.dateOfBirth), blocks, completeness })
})

router.put('/', async (req, res) => {
  const profile = await Profile.findOne({ userId: req.userId })
  const { dateOfBirth, address, lat, lng, visibility } = req.body

  for (const field of ['firstName', 'lastName', 'ethnicity', 'job']) {
    if (req.body[field] !== undefined) profile[field] = cleanText(req.body[field], 60)
  }
  for (const field of ['gender', 'pronouns', 'height', 'sexuality', 'intent', 'discoverable', 'anonymousDiscovery']) {
    if (req.body[field] !== undefined) profile[field] = req.body[field] === '' ? undefined : req.body[field]
  }
  if (profile.pronouns.length > 4) fail(400, 'Pick up to 4 pronouns')

  if (dateOfBirth) {
    const date = new Date(dateOfBirth)
    if (isNaN(date) || getAge(date) > 110) fail(400, 'Enter a valid birthday')
    if (getAge(date) < 18) fail(400, 'MIA is for adults aged 18 and over')
    if (profile.discoveryActive && date.getTime() !== profile.dateOfBirth.getTime()) fail(400, 'Your birthday can not be changed anymore')
    profile.dateOfBirth = date
  }
  if (lat !== undefined && lng !== undefined) {
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) fail(400, 'Enter a valid location')
    profile.location = { type: 'Point', coordinates: [Number(lng), Number(lat)] }
    profile.city = await findCity(Number(lat), Number(lng)).catch(() => undefined)
  } else if (address) {
    const place = await findAddress(cleanText(address, 200))
    profile.location = { type: 'Point', coordinates: place.coordinates }
    profile.city = place.city
  }
  if (visibility) {
    for (const field of Object.keys(profile.visibility.toObject())) {
      if (typeof visibility[field] === 'boolean') profile.visibility[field] = visibility[field]
    }
  }

  await profile.save()
  const completeness = await updateCompleteness(req.userId)
  res.json({ profile, completeness })
})

router.put('/preferences', async (req, res) => {
  const profile = await Profile.findOne({ userId: req.userId })
  for (const field of ['interestedIn', 'ageMin', 'ageMax', 'maxDistance', 'intents']) {
    if (req.body[field] !== undefined) profile.preferences[field] = req.body[field]
  }
  for (const field of ['minHeight', 'maxHeight', 'sexualities']) {
    if (req.body.dealbreakers?.[field] !== undefined) profile.preferences.dealbreakers[field] = req.body.dealbreakers[field]
  }
  if (profile.preferences.ageMin > profile.preferences.ageMax) fail(400, 'Minimum age is higher than maximum age')
  if (!profile.preferences.interestedIn.length) fail(400, 'Pick at least one gender')
  await profile.save()
  res.json(profile.preferences)
})

router.put('/notifications', async (req, res) => {
  const profile = await Profile.findOne({ userId: req.userId })
  for (const field of ['likes', 'matches', 'messages', 'unlocks']) {
    if (typeof req.body[field] === 'boolean') profile.notifications[field] = req.body[field]
  }
  await profile.save()
  res.json(profile.notifications)
})

router.get('/:userId', async (req, res) => {
  const me = req.userId
  const other = req.params.userId
  const profile = await Profile.findOne({ userId: other, status: 'active' })
  if (!profile || (await getRestrictedIds(me)).includes(other)) fail(404, 'This profile is not available')

  const allowed = await Match.exists({ users: { $all: [me, other] }, status: 'active' })
    || await Unlock.exists({ viewerId: me, candidateId: other, status: 'revealed' })
    || await Interaction.exists({ from: other, to: me, status: 'pending' })
    || (profile.discoverable && await canConnect(me, other))
  if (!allowed) fail(404, 'This profile is not available')
  res.json(await publicProfile(profile, await Profile.findOne({ userId: me })))
})

module.exports = router
