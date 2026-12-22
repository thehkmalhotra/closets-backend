const router = require('express').Router()
const Profile = require('../models/Profile')
const ProfileBlock = require('../models/ProfileBlock')
const Entity = require('../models/Entity')
const AnonCard = require('../models/AnonCard')
const Unlock = require('../models/Unlock')
const Event = require('../models/Event')
const { findCandidates, canConnect } = require('../utils/candidates')
const { getUserVectors, scoreCandidates } = require('../utils/compatibility')
const { categories, addObserved, entityNodes } = require('../utils/interests')
const { smallProfile } = require('../utils/publicProfile')
const { fail, runInOrder, runInBackground, notify } = require('../utils/helpers')

const revealLimits = { free: 3, premium: 25 }
const minimumLikes = 3
const minimumCategories = 2
const minimumScore = 0.25

const anonymousBlocks = userIds => ProfileBlock.find({
  userId: { $in: userIds }, visible: true, anonymous: true, status: 'active', type: { $nin: ['live', 'prompts', 'social', 'poke'] }
}).populate('items.entities')

const shuffle = list => list.map(item => [Math.random(), item]).sort((a, b) => a[0] - b[0]).map(pair => pair[1])

const getMe = async userId => {
  const me = await Profile.findOne({ userId })
  if (!me.discoveryActive) fail(403, 'Complete your profile to start discovering')
  return me
}

async function getUnlocks(userId) {
  const unlocks = await Unlock.find({ viewerId: userId, status: 'locked' }).sort('-score')
  const ready = []
  for (const unlock of unlocks) if (await canConnect(userId, unlock.candidateId)) ready.push(unlock)
  return ready
}

async function getRevealsLeft(user) {
  const week = new Date(Date.now() - 7 * 86400000)
  const used = await Unlock.countDocuments({ viewerId: user._id, revealedAt: { $gt: week } })
  return Math.max(0, revealLimits[user.plan] - used)
}

async function findUnlocks(me) {
  const liked = await AnonCard.find({ viewerId: me.userId, state: 'liked' })
  if (liked.length < minimumLikes) return
  const likedIds = liked.map(card => String(card.entityId))
  const people = await findCandidates(me, true)
  const ids = people.map(person => person.userId)
  const scores = await scoreCandidates(me.userId, ids)
  const blocks = await anonymousBlocks(ids)

  let added = 0
  for (const id of ids) {
    const items = blocks.filter(block => block.userId.equals(id)).flatMap(block => block.items.flatMap(item => item.entities))
    const shared = [...new Map(items.filter(entity => likedIds.includes(String(entity._id))).map(entity => [String(entity._id), entity])).values()]
    const kinds = new Set(shared.map(entity => categories[entity.kind]))
    if (shared.length >= minimumLikes && kinds.size >= minimumCategories && scores[id].score >= minimumScore) {
      await Unlock.create({ viewerId: me.userId, candidateId: id, score: scores[id].score })
      added++
    }
  }
  if (added) {
    const total = (await getUnlocks(me.userId)).length
    await notify(me.userId, 'unlocks', `${total} ${total === 1 ? 'Match' : 'Matches'} Unlocked`, '/discover')
  }
}

router.get('/', async (req, res) => {
  const me = await getMe(req.userId)
  const people = shuffle(await findCandidates(me, true))
  const blocks = await anonymousBlocks(people.map(person => person.userId))
  const used = await AnonCard.find({ viewerId: req.userId, state: { $ne: 'new' } })
  const usedIds = used.map(card => String(card.entityId))
  const mine = (await getUserVectors([req.userId]))[req.userId]

  const options = {}
  for (const block of blocks) {
    for (const entity of block.items.flatMap(item => item.entities)) {
      if (entity.kind === 'playlist' || entity.externalId.startsWith('manual:') || usedIds.includes(String(entity._id))) continue
      if (req.query.category && req.query.category !== categories[entity.kind]) continue
      const rank = entityNodes(entity).reduce((sum, node) => sum + (mine.topics[node.key] || 0) + (mine.entities[node.key] || 0), 0)
      const known = mine.topics[`category:${categories[entity.kind]}`] > 0
      options[entity._id] = { entity, ownerId: block.userId, rank, known }
    }
  }

  const ranked = Object.values(options).sort((a, b) => b.rank - a.rank)
  const familiar = ranked.slice(0, 14)
  const rest = shuffle(ranked.slice(14)).sort((a, b) => a.known - b.known)
  const cards = []
  for (const { entity, ownerId } of shuffle([...familiar, ...rest.slice(0, 6)])) {
    const card = await AnonCard.findOneAndUpdate(
      { viewerId: req.userId, entityId: entity._id },
      { ownerId },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    )
    cards.push({
      _id: card._id, category: categories[entity.kind], title: entity.title, image: entity.image,
      subtitle: entity.creator || entity.genres[0] || '', state: card.state
    })
  }
  res.json(cards)
})

router.post('/cards/:cardId', async (req, res) => {
  const me = await getMe(req.userId)
  const { action } = req.body
  const dwellTime = Math.min(Number(req.body.dwellTime) || 0, 600)
  if (!['like', 'skip', 'undo', 'dwell'].includes(action)) fail(400, 'Unknown action')
  const card = await AnonCard.findOne({ _id: req.params.cardId, viewerId: req.userId })
  if (!card) fail(404, 'This card is gone')

  const before = card.state
  const next = { like: 'liked', skip: 'skipped', undo: 'new' }[action]
  if (before === next) return res.json({ state: before })
  if (next) {
    const changed = await AnonCard.updateOne({ _id: card._id, state: before }, { state: next })
    if (!changed.modifiedCount) fail(409, 'Please try again')
  }
  await Event.create({
    actorUserId: req.userId, targetUserId: card.ownerId, entityIds: [card.entityId], action, mode: 'incognito', dwellTime,
    undoOf: action === 'undo' ? before : undefined
  })

  const oldAction = { liked: 'like', skipped: 'skip' }[before]
  const update = async () => {
    if (next && oldAction) await addObserved(req.userId, [card.entityId], oldAction, 0, true)
    if (action !== 'undo') await addObserved(req.userId, [card.entityId], action, dwellTime)
    if (action === 'like') await findUnlocks(me)
  }
  if (action === 'like') await runInOrder(update)
  else runInBackground(update)
  const unlocked = action === 'like' ? (await getUnlocks(req.userId)).length : undefined
  res.json({ state: next || before, unlocked })
})

router.get('/unlocks', async (req, res) => {
  const unlocks = await getUnlocks(req.userId)
  res.json({ unlocked: unlocks.length, revealsLeft: await getRevealsLeft(req.user), plan: req.user.plan })
})

router.post('/reveal', async (req, res) => {
  const result = await runInOrder(async () => {
    const [unlock] = await getUnlocks(req.userId)
    if (!unlock) fail(404, 'No unlocked matches right now')
    if (!await getRevealsLeft(req.user)) fail(402, req.user.plan === 'free' ? 'No free reveals left this week. Go premium for more' : 'No reveals left this week')
    unlock.status = 'revealed'
    unlock.revealedAt = new Date()
    unlock.planUsed = req.user.plan
    await unlock.save()
    return unlock
  })
  await Event.create({ actorUserId: req.userId, targetUserId: result.candidateId, action: 'reveal', mode: 'incognito' })

  const profile = await Profile.findOne({ userId: result.candidateId })
  const liked = await AnonCard.find({ viewerId: req.userId, state: 'liked' })
  const blocks = await anonymousBlocks([result.candidateId])
  const theirIds = blocks.flatMap(block => block.items.flatMap(item => item.entities.map(entity => String(entity._id))))
  const shared = await Entity.find({ _id: { $in: liked.map(card => card.entityId).filter(id => theirIds.includes(String(id))) } })
  const photos = await ProfileBlock.find({ userId: result.candidateId, type: { $in: ['live', 'outfit'] }, visible: true, status: 'active' })
  res.json({
    ...smallProfile(profile),
    image: photos.flatMap(block => block.items)[0]?.image,
    shared: shared.map(entity => ({ title: entity.title, category: categories[entity.kind] })),
    revealsLeft: await getRevealsLeft(req.user)
  })
})

module.exports = router
