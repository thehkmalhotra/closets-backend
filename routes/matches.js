const router = require('express').Router()
const Match = require('../models/Match')
const Message = require('../models/Message')
const Profile = require('../models/Profile')
const ProfileBlock = require('../models/ProfileBlock')
const Event = require('../models/Event')
const { upload, uploadImage } = require('../utils/r2')
const { readImage } = require('../utils/ai')
const { learnFromOutcome } = require('../utils/compatibility')
const { smallProfile } = require('../utils/publicProfile')
const { fail, cleanText, notify } = require('../utils/helpers')

const onlineTime = 5 * 60000

async function getMatch(req) {
  const match = await Match.findOne({ _id: req.params.id, users: req.userId, status: 'active' })
  if (!match) fail(404, 'This conversation is not available')
  const otherId = match.users.find(id => !id.equals(req.userId))
  return { match, otherId }
}

async function showPerson(userId) {
  const profile = await Profile.findOne({ userId })
  const block = await ProfileBlock.findOne({ userId, type: { $in: ['live', 'outfit'] }, visible: true, status: 'active', 'items.0': { $exists: true } })
  return { ...smallProfile(profile), image: block?.items[0].image, online: Date.now() - profile.lastActive < onlineTime }
}

router.get('/', async (req, res) => {
  const matches = await Match.find({ users: req.userId, status: 'active' }).sort('-lastMessageAt')
  await Message.updateMany({ matchId: { $in: matches.map(match => match._id) }, from: { $ne: req.userId }, deliveredAt: null }, { deliveredAt: new Date() })
  const list = []
  for (const match of matches) {
    const otherId = match.users.find(id => !id.equals(req.userId))
    list.push({
      _id: match._id,
      person: await showPerson(otherId),
      context: match.context,
      lastMessage: match.lastMessage,
      lastMessageAt: match.lastMessageAt,
      archived: match.archivedBy.some(id => id.equals(req.userId)),
      unread: await Message.countDocuments({ matchId: match._id, from: otherId, readAt: null })
    })
  }
  res.json(list)
})

router.get('/:id', async (req, res) => {
  const { match, otherId } = await getMatch(req)
  const filter = { matchId: match._id }
  if (req.query.before) filter.createdAt = { $lt: new Date(String(req.query.before)) }
  const now = new Date()
  await Message.updateMany({ matchId: match._id, from: otherId, readAt: null }, [{ $set: { readAt: now, deliveredAt: { $ifNull: ['$deliveredAt', now] } } }], { updatePipeline: true })
  const messages = await Message.find(filter).select('-mediaKey').sort('-createdAt').limit(50)
  res.json({ _id: match._id, context: match.context, person: await showPerson(otherId), messages: messages.reverse() })
})

router.post('/:id/messages', upload.single('file'), async (req, res) => {
  const { match, otherId } = await getMatch(req)
  const text = cleanText(req.body.text)
  if (!text && !req.file) fail(400, 'Write a message first')
  const message = new Message({ matchId: match._id, from: req.userId, text })
  if (req.file) {
    if ((await readImage(req.file.buffer, [])).unsafe) fail(400, 'This photo breaks our community rules')
    const saved = await uploadImage(req.file, `chats/${match._id}`)
    message.image = saved.url
    message.mediaKey = saved.key
  }
  await message.save()
  await Match.updateOne({ _id: match._id }, { lastMessage: text || 'Photo', lastMessageAt: new Date(), archivedBy: [] })
  await Event.create({ actorUserId: req.userId, targetUserId: otherId, action: 'message' })
  const me = await Profile.findOne({ userId: req.userId })
  await notify(otherId, 'messages', `New message from ${me.firstName}`, `/chat/${match._id}`)
  res.status(201).json(message)
})

router.put('/:id/archive', async (req, res) => {
  const { match } = await getMatch(req)
  const change = req.body.archived ? { $addToSet: { archivedBy: req.userId } } : { $pull: { archivedBy: req.userId } }
  await Match.updateOne({ _id: match._id }, change)
  res.json({ archived: Boolean(req.body.archived) })
})

router.post('/:id/unmatch', async (req, res) => {
  const { match, otherId } = await getMatch(req)
  match.status = 'unmatched'
  await match.save()
  await Event.create({ actorUserId: req.userId, targetUserId: otherId, action: 'unmatch' })
  await learnFromOutcome(req.userId, otherId, false)
  res.json({ message: 'Unmatched' })
})

module.exports = router
