const ProfileBlock = require('../models/ProfileBlock')
const Entity = require('../models/Entity')
const Interest = require('../models/Interest')

const categories = {
  song: 'Music', artist: 'Music', playlist: 'Music', movie: 'Movies', book: 'Books',
  place: 'Places', style: 'Fashion', food: 'Food', travel: 'Travel', topic: 'Prompts'
}

const signals = { like: 1, double_like: 2, comment: 1.5, message: 2, poke: 0.5, skip: -0.5 }

const daysSince = date => (Date.now() - new Date(date)) / 86400000

function entityNodes(entity) {
  const links = [`category:${categories[entity.kind]}`]
  if (entity.creator) links.push(`creator:${entity.creator.toLowerCase()}`)
  for (const genre of entity.genres) links.push(`genre:${genre.toLowerCase()}`)
  const nodes = links.map(key => ({ key, label: key.split(':')[1], weight: key.startsWith('category') ? 0.2 : 0.5, links: [] }))
  return [{ key: `entity:${entity._id}`, label: entity.title, weight: 1, links }, ...nodes]
}

async function rebuildDeclared(userId) {
  const blocks = await ProfileBlock.find({ userId, status: 'active' }).populate('items.entities items.inferredEntities')
  const found = {}
  const add = (entity, source, date) => {
    for (const node of entityNodes(entity)) {
      const id = source + node.key
      if (!found[id]) found[id] = { userId, key: node.key, label: node.label, links: node.links, source, strength: 0, count: 0, lastSeen: date }
      found[id].strength += node.weight
      found[id].count++
      found[id].confidence = source === 'declared' ? 1 : 0.5
      if (date > found[id].lastSeen) found[id].lastSeen = date
    }
  }
  for (const block of blocks) {
    for (const item of block.items) {
      item.entities.forEach(entity => add(entity, 'declared', item.updatedAt))
      item.inferredEntities.forEach(entity => add(entity, 'inferred', item.updatedAt))
    }
  }
  await Interest.deleteMany({ userId, source: { $ne: 'observed' } })
  await Interest.insertMany(Object.values(found))
}

async function addObserved(userId, entityIds, action, dwellTime = 0, undo = false) {
  let signal = action === 'dwell' ? Math.min(dwellTime / 60, 1) * 0.2 : signals[action]
  if (!signal) return
  if (undo) signal = -signal
  const entities = await Entity.find({ _id: { $in: entityIds } })
  for (const entity of entities) {
    for (const node of entityNodes(entity)) {
      const interest = await Interest.findOne({ userId, key: node.key, source: 'observed' })
        || new Interest({ userId, key: node.key, label: node.label, links: node.links, source: 'observed', confidence: 0.3 })
      const old = interest.strength * 0.5 ** (daysSince(interest.lastSeen) / 30)
      interest.strength = Math.max(-5, Math.min(10, old + signal * node.weight))
      if (action !== 'dwell') {
        interest.count = Math.max(0, interest.count + (undo ? -1 : 1))
        interest.confidence = Math.min(0.95, 0.5 + interest.count * 0.1)
      }
      interest.lastSeen = new Date()
      await interest.save()
    }
  }
}

module.exports = { categories, daysSince, rebuildDeclared, addObserved, entityNodes }
