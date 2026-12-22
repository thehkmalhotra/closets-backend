const Profile = require('../models/Profile')
const Match = require('../models/Match')
const Message = require('../models/Message')
const Interaction = require('../models/Interaction')
const Event = require('../models/Event')
const { canConnect } = require('./candidates')
const { learnFromOutcome } = require('./compatibility')
const { notify } = require('./helpers')

const makePair = (a, b) => [String(a), String(b)].sort().join('-')

async function createMatch(userId, otherId) {
  const pair = makePair(userId, otherId)
  if (await Match.exists({ pair })) return null
  if (!await canConnect(userId, otherId)) return null

  const interactions = await Interaction.find({
    status: 'pending',
    $or: [{ from: userId, to: otherId }, { from: otherId, to: userId }]
  }).sort('createdAt')
  if (new Set(interactions.map(item => String(item.from))).size < 2) return null

  const first = interactions[0]
  const match = await Match.create({ users: [userId, otherId], pair, interactionId: first._id, context: first.context })
  for (const item of interactions) {
    if (item.message) {
      await Message.create({ matchId: match._id, from: item.from, text: item.message, context: item.context })
      match.lastMessage = item.message
    }
  }
  await match.save()
  await Interaction.updateMany({ _id: { $in: interactions.map(item => item._id) } }, { status: 'matched' })
  await Event.create({ actorUserId: userId, targetUserId: otherId, action: 'match' })
  await learnFromOutcome(userId, otherId, true)

  const me = await Profile.findOne({ userId })
  const other = await Profile.findOne({ userId: otherId })
  await notify(userId, 'matches', `You and ${other.firstName} like each other`, `/chat/${match._id}`)
  await notify(otherId, 'matches', `You and ${me.firstName} like each other`, `/chat/${match._id}`)
  return match
}

module.exports = { createMatch, makePair }
