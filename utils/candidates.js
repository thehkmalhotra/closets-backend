const Profile = require('../models/Profile')
const BlockedUser = require('../models/BlockedUser')
const Report = require('../models/Report')
const Match = require('../models/Match')
const Interaction = require('../models/Interaction')
const Unlock = require('../models/Unlock')
const { getAge, distanceKm } = require('./helpers')

function accepts(viewer, person) {
  const wants = viewer.preferences
  const age = getAge(person.dateOfBirth)
  if (!viewer.location?.coordinates || !person.location?.coordinates) return false
  if (!wants.interestedIn.includes(person.gender)) return false
  if (age < 18 || age < wants.ageMin || age > wants.ageMax) return false
  if (wants.intents.length && !wants.intents.includes(person.intent)) return false
  if (person.height && (person.height < wants.dealbreakers.minHeight || person.height > wants.dealbreakers.maxHeight)) return false
  if (wants.dealbreakers.sexualities.length && !wants.dealbreakers.sexualities.includes(person.sexuality)) return false
  if (wants.dealbreakers.relationshipTypes.length && !wants.dealbreakers.relationshipTypes.includes(person.relationshipType)) return false
  if (wants.dealbreakers.religions.length && !person.religion.some(name => wants.dealbreakers.religions.includes(name))) return false
  return distanceKm(viewer.location.coordinates, person.location.coordinates) <= wants.maxDistance
}

async function getRestrictedIds(userId) {
  const blocks = await BlockedUser.find({ $or: [{ from: userId }, { to: userId }] })
  const reports = await Report.find({ type: 'report', $or: [{ from: userId }, { about: userId }] })
  const pairs = [...blocks.map(b => [b.from, b.to]), ...reports.map(r => [r.from, r.about])]
  return pairs.flat().map(String).filter(id => id !== String(userId))
}

async function canConnect(userId, otherId) {
  const me = await Profile.findOne({ userId, status: 'active' })
  const other = await Profile.findOne({ userId: otherId, status: 'active' })
  if (!me || !other || !me.discoveryActive || !other.discoveryActive) return false
  if ((await getRestrictedIds(userId)).includes(String(otherId))) return false
  return accepts(me, other) && accepts(other, me)
}

async function findCandidates(me, anonymous = false) {
  const userId = me.userId
  const monthAgo = new Date(Date.now() - 30 * 86400000)
  const matches = await Match.find({ users: userId })
  const sent = await Interaction.find({
    from: userId,
    $or: [{ status: { $in: ['pending', 'matched', 'rejected'] } }, { status: 'skipped', createdAt: { $gt: monthAgo } }]
  })
  const refused = await Interaction.find({ to: userId, status: 'rejected' })
  const unlocks = anonymous ? await Unlock.find({ viewerId: userId }) : []
  const hidden = [
    userId,
    ...await getRestrictedIds(userId),
    ...matches.flatMap(match => match.users),
    ...sent.map(item => item.to),
    ...refused.map(item => item.from),
    ...unlocks.map(item => item.candidateId)
  ]

  const oldest = new Date()
  oldest.setFullYear(oldest.getFullYear() - me.preferences.ageMax - 1)
  const youngest = new Date()
  youngest.setFullYear(youngest.getFullYear() - me.preferences.ageMin)

  const filter = {
    userId: { $nin: hidden },
    status: 'active',
    discoverable: true,
    discoveryActive: true,
    gender: { $in: me.preferences.interestedIn },
    'preferences.interestedIn': me.gender,
    dateOfBirth: { $gte: oldest, $lte: youngest },
    lastActive: { $gt: new Date(Date.now() - 60 * 86400000) },
    location: { $near: { $geometry: me.location, $maxDistance: me.preferences.maxDistance * 1000 } }
  }
  if (anonymous) filter.anonymousDiscovery = true
  const people = await Profile.find(filter).limit(200)
  return people.filter(person => accepts(me, person) && accepts(person, me))
}

module.exports = { canConnect, findCandidates, getRestrictedIds }
