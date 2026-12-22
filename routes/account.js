const router = require('express').Router()
const Profile = require('../models/Profile')
const ProfileBlock = require('../models/ProfileBlock')
const Interest = require('../models/Interest')
const Affinity = require('../models/Affinity')
const Event = require('../models/Event')
const Interaction = require('../models/Interaction')
const AnonCard = require('../models/AnonCard')
const Unlock = require('../models/Unlock')
const Match = require('../models/Match')
const Message = require('../models/Message')
const Notification = require('../models/Notification')
const BlockedUser = require('../models/BlockedUser')
const { clearLogin, isDemo } = require('../utils/auth')
const { deleteFile } = require('../utils/r2')
const { fail } = require('../utils/helpers')

router.get('/', async (req, res) => {
  const { email, phone, plan, connectedMusic } = req.user
  res.json({ email, phone, plan, connectedMusic, demo: isDemo() })
})

router.put('/plan', async (req, res) => {
  if (!isDemo()) fail(503, 'Payments are not connected yet')
  req.user.plan = req.body.plan === 'premium' ? 'premium' : 'free'
  await req.user.save()
  res.json({ plan: req.user.plan })
})

router.delete('/', async (req, res) => {
  if (req.body.confirm !== 'DELETE') fail(400, 'Type DELETE to confirm')
  const userId = req.userId
  const matches = await Match.find({ users: userId })
  const inMatches = { matchId: { $in: matches.map(match => match._id) } }
  const blocks = await ProfileBlock.find({ userId })
  const messages = await Message.find({ ...inMatches, mediaKey: { $exists: true } })
  const keys = [...blocks.flatMap(block => block.items.map(item => [item.mediaKey, item.backMediaKey]).flat()), ...messages.map(message => message.mediaKey)]
  await Promise.all(keys.map(deleteFile))

  await Message.deleteMany(inMatches)
  await Match.deleteMany({ users: userId })
  await Promise.all([ProfileBlock, Interest, Notification, Profile].map(model => model.deleteMany({ userId })))
  await Affinity.deleteMany({ $or: [{ userId }, { candidateId: userId }] })
  await Event.deleteMany({ $or: [{ actorUserId: userId }, { targetUserId: userId }] })
  await Interaction.deleteMany({ $or: [{ from: userId }, { to: userId }] })
  await BlockedUser.deleteMany({ $or: [{ from: userId }, { to: userId }] })
  await AnonCard.deleteMany({ $or: [{ viewerId: userId }, { ownerId: userId }] })
  await Unlock.deleteMany({ $or: [{ viewerId: userId }, { candidateId: userId }] })
  await req.user.deleteOne()
  clearLogin(res)
  res.json({ message: 'Account deleted' })
})

module.exports = router
