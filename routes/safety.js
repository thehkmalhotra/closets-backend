const router = require('express').Router()
const BlockedUser = require('../models/BlockedUser')
const Report = require('../models/Report')
const Match = require('../models/Match')
const Interaction = require('../models/Interaction')
const Profile = require('../models/Profile')
const Event = require('../models/Event')
const { makePair } = require('../utils/matching')
const { learnFromOutcome } = require('../utils/compatibility')
const { fail, cleanText } = require('../utils/helpers')

async function cutContact(userId, otherId, action) {
  await Match.updateOne({ pair: makePair(userId, otherId) }, { status: 'blocked' })
  await Interaction.updateMany({ status: 'pending', $or: [{ from: userId, to: otherId }, { from: otherId, to: userId }] }, { status: 'withdrawn' })
  await Event.create({ actorUserId: userId, targetUserId: otherId, action })
  await learnFromOutcome(userId, otherId, false)
}

async function getOther(req) {
  const otherId = String(req.body.userId)
  if (otherId === String(req.userId) || !await Profile.exists({ userId: otherId })) fail(404, 'User not found')
  return otherId
}

router.get('/blocked', async (req, res) => {
  const blocked = await BlockedUser.find({ from: req.userId })
  const people = await Profile.find({ userId: { $in: blocked.map(item => item.to) } })
  res.json(people.map(person => ({ userId: person.userId, firstName: person.firstName })))
})

router.post('/block', async (req, res) => {
  const otherId = await getOther(req)
  await BlockedUser.updateOne({ from: req.userId, to: otherId }, {}, { upsert: true })
  await cutContact(req.userId, otherId, 'block')
  res.json({ message: 'Blocked' })
})

router.post('/unblock', async (req, res) => {
  await BlockedUser.deleteOne({ from: req.userId, to: String(req.body.userId) })
  res.json({ message: 'Unblocked' })
})

router.post('/report', async (req, res) => {
  const otherId = await getOther(req)
  const reason = String(req.body.reason || '').trim()
  if (!reason) fail(400, 'Pick a reason')
  await Report.create({ type: 'report', from: req.userId, about: otherId, reason, details: req.body.details })
  await cutContact(req.userId, otherId, 'report')
  const reporters = await Report.distinct('from', { about: otherId, status: 'open' })
  if (reporters.length >= 5) await Profile.updateOne({ userId: otherId, status: 'active' }, { status: 'review' })
  res.json({ message: 'Thank you. We will look into it' })
})

router.post('/support', async (req, res) => {
  const details = cleanText(req.body.details, 2000)
  if (!details) fail(400, 'Write a message first')
  await Report.create({ type: 'support', from: req.userId, reason: 'Support', details })
  res.json({ message: 'We got your message' })
})

module.exports = router
