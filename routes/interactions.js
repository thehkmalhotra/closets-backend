const router = require('express').Router()
const Profile = require('../models/Profile')
const ProfileBlock = require('../models/ProfileBlock')
const Interaction = require('../models/Interaction')
const Match = require('../models/Match')
const Event = require('../models/Event')
const { canConnect } = require('../utils/candidates')
const { addObserved } = require('../utils/interests')
const { createMatch, makePair } = require('../utils/matching')
const { learnFromOutcome } = require('../utils/compatibility')
const { smallProfile } = require('../utils/publicProfile')
const { fail, cleanText, notify, runInOrder, runInBackground } = require('../utils/helpers')

const positive = ['like', 'double_like', 'comment', 'message', 'poke']
const words = { like: 'liked', double_like: 'double liked', comment: 'commented on', message: 'wrote to you about', poke: 'poked' }

async function findContent(userId, blockId, itemId) {
  if (!blockId) return {}
  const block = await ProfileBlock.findOne({ _id: blockId, userId, visible: true, status: 'active' }).populate('items.entities')
  const item = itemId ? block?.items.id(itemId) : block?.items[0]
  if (!item) fail(404, 'This content is gone')
  const entity = item.entities[0]
  return {
    profileBlockId: block._id,
    itemId: item._id,
    entityIds: item.entities.map(entity => entity._id),
    context: { type: block.type, title: item.prompt || item.text || entity?.title || block.type, image: item.image || entity?.image },
    pokeText: block.type === 'poke' ? item.text : undefined
  }
}

router.post('/', async (req, res) => {
  const { toUserId, blockId, itemId, action } = req.body
  const from = req.userId
  const to = String(toUserId)
  if (to === String(from) || ![...positive, 'skip', 'dwell'].includes(action)) fail(400, 'Unknown action')
  if (!await canConnect(from, to)) fail(403, 'You can not interact with this profile')

  const { context, pokeText, ...content } = await findContent(to, blockId, itemId)
  const dwellTime = Math.min(Number(req.body.dwellTime) || 0, 600)
  if (action === 'dwell') {
    await Event.create({ actorUserId: from, targetUserId: to, ...content, action, dwellTime })
    if (content.entityIds) runInBackground(() => addObserved(from, content.entityIds, action, dwellTime))
    return res.json({ message: 'Saved' })
  }

  const message = cleanText(req.body.message) || (action === 'poke' ? pokeText : undefined)
  if (['comment', 'message'].includes(action) && !message) fail(400, 'Write a message first')

  const result = await runInOrder(async () => {
    const oldMatch = await Match.findOne({ pair: makePair(from, to) })
    if (oldMatch && oldMatch.status !== 'active') fail(403, 'You can not interact with this profile')
    if (oldMatch && action !== 'like') fail(400, 'You already matched. Continue in the chat')
    if (action === 'like') {
      const same = await Interaction.findOne({ from, to, action, itemId: content.itemId || null, status: { $in: ['pending', 'matched'] } })
      if (same) return { interaction: same, repeated: true }
    }
    const status = action === 'skip' ? 'skipped' : oldMatch ? 'matched' : 'pending'
    const interaction = await Interaction.create({ from, to, action, ...content, context, message, status })
    await Event.create({ actorUserId: from, targetUserId: to, ...content, action, message, dwellTime })
    if (action === 'skip') {
      if (!content.entityIds) await learnFromOutcome(from, to, false)
      await Interaction.updateMany({ from: to, to: from, status: 'pending' }, { status: 'rejected' })
      await Interaction.updateMany({ from, to, status: 'pending' }, { status: 'withdrawn' })
    }
    const match = status === 'pending' ? await createMatch(from, to) : null
    return { interaction, match }
  })
  if (result.repeated) return res.json(result)

  if (content.entityIds) runInBackground(() => addObserved(from, content.entityIds, action))
  if (positive.includes(action) && !result.match) {
    const me = await Profile.findOne({ userId: from })
    await notify(to, 'likes', `${me.firstName} ${words[action]} ${context ? 'your ' + context.type : 'your profile'}`, '/matches')
  }
  res.status(201).json(result)
})

router.get('/incoming', async (req, res) => {
  const items = await Interaction.find({ to: req.userId, status: 'pending' }).sort('-createdAt')
  const people = await Profile.find({ userId: { $in: items.map(item => item.from) }, status: 'active' })
  const photos = await ProfileBlock.find({ userId: { $in: people.map(person => person.userId) }, type: { $in: ['live', 'outfit'] }, visible: true, status: 'active', 'items.0': { $exists: true } })
  const list = []
  for (const person of people) {
    if (!await canConnect(req.userId, person.userId)) continue
    const theirs = items.filter(item => item.from.equals(person.userId))
    list.push({
      person: { ...smallProfile(person), image: photos.find(block => block.userId.equals(person.userId))?.items[0].image },
      createdAt: theirs[0].createdAt,
      interactions: theirs.map(({ _id, action, message, context }) => ({ _id, action, message, context }))
    })
  }
  res.json(list.sort((a, b) => b.createdAt - a.createdAt))
})

router.post('/:id/reject', async (req, res) => {
  const interaction = await Interaction.findOne({ _id: req.params.id, to: req.userId, status: 'pending' })
  if (!interaction) fail(404, 'This is gone')
  await Interaction.updateMany({ from: interaction.from, to: req.userId, status: 'pending' }, { status: 'rejected' })
  await Event.create({ actorUserId: req.userId, targetUserId: interaction.from, action: 'reject' })
  res.json({ message: 'Dismissed' })
})

router.post('/:id/undo', async (req, res) => {
  const interaction = await Interaction.findOneAndUpdate(
    { _id: req.params.id, from: req.userId, status: { $in: ['pending', 'skipped'] } },
    { status: 'withdrawn' }
  )
  if (!interaction) fail(404, 'This can not be undone')
  await Event.create({
    actorUserId: req.userId, targetUserId: interaction.to, profileBlockId: interaction.profileBlockId, itemId: interaction.itemId,
    entityIds: interaction.entityIds, action: 'undo', undoOf: interaction.action
  })
  runInBackground(() => addObserved(req.userId, interaction.entityIds, interaction.action, 0, true))
  res.json({ message: 'Undone' })
})

module.exports = router
