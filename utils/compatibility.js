const Interest = require('../models/Interest')
const Affinity = require('../models/Affinity')
const Weight = require('../models/Weight')
const { daysSince } = require('./interests')

async function getUserVectors(userIds) {
  const vectors = {}
  for (const id of userIds) vectors[id] = { entities: {}, topics: {}, behaviour: {} }
  const interests = await Interest.find({ userId: { $in: userIds } }).lean()
  for (const interest of interests) {
    const vector = vectors[interest.userId]
    const halfLife = interest.source === 'observed' ? 30 : 365
    const value = interest.strength * interest.confidence * 0.5 ** (daysSince(interest.lastSeen) / halfLife)
    const group = interest.key.startsWith('entity:') ? vector.entities : vector.topics
    group[interest.key] = (group[interest.key] || 0) + value
    if (interest.source === 'observed') vector.behaviour[interest.key] = value
  }
  return vectors
}

function cosine(a, b) {
  let dot = 0
  for (const key in a) if (b[key]) dot += a[key] * b[key]
  const size = vector => Math.sqrt(Object.values(vector).reduce((sum, n) => sum + n * n, 0))
  const total = size(a) * size(b)
  return total ? Math.max(0, dot / total) : 0
}

async function scoreCandidates(userId, candidateIds) {
  if (!candidateIds.length) return {}
  const vectors = await getUserVectors([userId, ...candidateIds])
  const weights = await Weight.findOne({ name: 'affinity' }) || new Weight()
  const mine = vectors[userId]
  const popular = await Interest.aggregate([
    { $match: { key: { $in: Object.keys(mine.entities) }, source: 'declared' } },
    { $group: { _id: '$key', users: { $sum: 1 } } }
  ])
  const popularity = Object.fromEntries(popular.map(item => [item._id, item.users]))

  const scores = {}
  for (const id of candidateIds) {
    const theirs = vectors[id]
    let shared = 0
    for (const key in mine.entities) {
      const strength = Math.min(mine.entities[key], theirs.entities[key] || 0, 1)
      if (strength > 0) shared += strength / Math.log2(2 + (popularity[key] || 0) / 10)
    }
    const exact = 1 - Math.exp(-shared / 2)
    const semantic = cosine(mine.topics, theirs.topics)
    const behavioural = cosine(mine.behaviour, theirs.behaviour)
    const hasBehaviour = Object.keys(mine.behaviour).length && Object.keys(theirs.behaviour).length
    const total = weights.exact + weights.semantic + (hasBehaviour ? weights.behavioural : 0)
    const score = (exact * weights.exact + semantic * weights.semantic + (hasBehaviour ? behavioural * weights.behavioural : 0)) / total
    scores[id] = { exact, semantic, behavioural, score }
  }

  await Affinity.bulkWrite(candidateIds.map(candidateId => ({
    updateOne: { filter: { userId, candidateId }, update: scores[candidateId], upsert: true }
  })))
  return scores
}

async function learnFromOutcome(userId, otherId, good) {
  const affinity = await Affinity.findOne({ userId, candidateId: otherId })
  if (!affinity) return
  const weights = await Weight.findOne({ name: 'affinity' }) || new Weight()
  const names = ['exact', 'semantic', 'behavioural']
  const best = names.reduce((a, b) => affinity[a] >= affinity[b] ? a : b)
  weights[best] = Math.max(0.1, weights[best] + (good ? 0.01 : -0.01))
  const total = names.reduce((sum, name) => sum + weights[name], 0)
  names.forEach(name => { weights[name] = weights[name] / total })
  await weights.save()
}

module.exports = { getUserVectors, scoreCandidates, learnFromOutcome }
