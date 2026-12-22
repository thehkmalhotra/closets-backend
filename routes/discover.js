const router = require('express').Router()
const Profile = require('../models/Profile')
const Event = require('../models/Event')
const Interaction = require('../models/Interaction')
const { findCandidates } = require('../utils/candidates')
const { scoreCandidates } = require('../utils/compatibility')
const { publicProfile } = require('../utils/publicProfile')
const { daysSince } = require('../utils/interests')
const { fail } = require('../utils/helpers')

router.get('/', async (req, res) => {
  const me = await Profile.findOne({ userId: req.userId })
  if (!me.discoveryActive) fail(403, 'Complete your profile to start discovering')

  const people = await findCandidates(me)
  const ids = people.map(person => person.userId)
  const scores = await scoreCandidates(req.userId, ids)
  const likedMe = (await Interaction.find({ from: { $in: ids }, to: req.userId, status: 'pending' })).map(item => String(item.from))
  const lastWeek = new Date(Date.now() - 7 * 86400000)
  const seen = (await Event.find({ actorUserId: req.userId, action: 'dwell', createdAt: { $gt: lastWeek } })).map(event => String(event.targetUserId))

  const ranked = people.map(person => {
    const id = String(person.userId)
    let rank = scores[id].score * 0.6
    rank += person.completeness / 100 * 0.15
    rank += Math.max(0, 1 - daysSince(person.lastActive) / 30) * 0.1
    if (person.intent && person.intent === me.intent) rank += 0.05
    if (likedMe.includes(id)) rank += 0.1
    if (seen.includes(id)) rank -= 0.2
    return { person, rank, affinity: Math.round(scores[id].score * 100) }
  }).sort((a, b) => b.rank - a.rank)

  const feed = ranked.splice(0, 8)
  for (let i = 0; i < 2 && ranked.length; i++) {
    const [surprise] = ranked.splice(Math.floor(Math.random() * ranked.length), 1)
    feed.splice(4 + i * 4, 0, surprise)
  }
  res.json(await Promise.all(feed.map(async ({ person, affinity }) => ({ ...await publicProfile(person, me), affinity }))))
})

module.exports = router
