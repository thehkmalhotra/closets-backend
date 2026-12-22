const router = require('express').Router()
const jwt = require('jsonwebtoken')
const ProfileBlock = require('../models/ProfileBlock')
const Entity = require('../models/Entity')
const updateCompleteness = require('../utils/completeness')
const { upload, uploadImage, uploadCutout, uploadAudio, deleteFile } = require('../utils/r2')
const { styleTags, galleryTags, findTopics, transcribe, readImage } = require('../utils/ai')
const { saveEntity, getJson, addMovieDetails } = require('../utils/search')
const { rebuildDeclared } = require('../utils/interests')
const { fail, cleanText, runInBackground } = require('../utils/helpers')

const entityKinds = { music: ['song', 'artist', 'playlist'], movies: ['movie'], books: ['book'], places: ['place'] }
const limits = { prompts: 6, social: 2, poke: 1 }
const platforms = { 'instagram.com': 'Instagram', 'tiktok.com': 'TikTok', 'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'x.com': 'X', 'pinterest.com': 'Pinterest' }
const embeds = { TikTok: 'https://www.tiktok.com/oembed?url=', YouTube: 'https://www.youtube.com/oembed?format=json&url=' }

async function tagEntities(tags) {
  const entities = []
  for (const tag of tags) {
    let kind = 'travel'
    if (styleTags.includes(tag)) kind = 'style'
    if (['food', 'restaurants'].includes(tag)) kind = 'food'
    entities.push(await saveEntity({ kind, externalId: tag, title: tag, genres: [kind === 'style' ? 'fashion' : kind] }))
  }
  return entities.map(entity => entity._id)
}

async function topicEntities(text) {
  const entities = []
  for (const topic of findTopics(text)) entities.push(await saveEntity({ kind: 'topic', externalId: topic, title: topic, genres: [topic] }))
  return entities.map(entity => entity._id)
}

function readTags(value, allowed) {
  const tags = Array.isArray(value) ? value : String(value || '').split(',')
  return tags.map(tag => String(tag).trim().toLowerCase()).filter(tag => allowed.includes(tag))
}

async function makeItem(type, req) {
  const { body, userId } = req
  const file = req.files?.file?.[0]
  const back = req.files?.back?.[0]

  if (entityKinds[type]) {
    const entity = await Entity.findById(body.entityId)
    if (!entity || !entityKinds[type].includes(entity.kind)) fail(400, 'Pick something from the search list')
    if (type === 'movies') await addMovieDetails(entity)
    return { entities: [entity._id], source: 'search' }
  }

  if (['outfit', 'gallery', 'live'].includes(type)) {
    if (!file || (type === 'live' && !back)) fail(400, type === 'live' ? 'Take a front and a back photo' : 'Add a photo')
    const item = { text: cleanText(body.text, 200), source: 'upload' }
    if (type === 'live') {
      try {
        if (jwt.verify(body.captureToken, process.env.JWT_SECRET).capture !== String(userId)) throw new Error()
      } catch {
        fail(400, 'Live photos must be taken with the in-app camera')
      }
      item.source = 'camera'
      item.capturedAt = new Date()
    }
    const allowed = type === 'outfit' ? styleTags : galleryTags
    const found = await readImage(file.buffer, allowed)
    if (found.unsafe || (back && (await readImage(back.buffer, allowed)).unsafe)) fail(400, 'This photo breaks our community rules')
    if (type !== 'live') {
      item.tags = readTags(body.tags, allowed)
      item.entities = await tagEntities(item.tags)
      item.inferredEntities = await tagEntities(found.tags.filter(tag => !item.tags.includes(tag)))
    }
    const folder = `users/${userId}/${type}`
    if (type === 'outfit') {
      const saved = await uploadCutout(file, folder)
      return { ...item, source: body.source === 'camera' ? 'camera' : 'upload', image: saved.url, mediaKey: saved.key, cutout: true, x: 50, y: 50, size: 45, turn: 0 }
    }
    const saved = await uploadImage(file, folder)
    if (back) {
      const savedBack = await uploadImage(back, folder)
      item.backImage = savedBack.url
      item.backMediaKey = savedBack.key
    }
    return { ...item, image: saved.url, mediaKey: saved.key }
  }

  if (type === 'prompts') {
    const item = { prompt: cleanText(body.prompt, 100), text: cleanText(body.text, 300), source: 'text' }
    if (!item.prompt || (!item.text && !file)) fail(400, 'Pick a prompt and answer it')
    if (file) {
      item.transcript = cleanText(await transcribe(file.buffer) || body.transcript, 2000)
      const saved = await uploadAudio(file, `users/${userId}/audio`)
      item.audio = saved.url
      item.mediaKey = saved.key
    }
    item.inferredEntities = await topicEntities(`${item.text} ${item.transcript || ''}`)
    return item
  }

  if (type === 'social') {
    if (!URL.canParse(body.url)) fail(400, 'Enter a valid post link')
    const url = new URL(body.url)
    const platform = platforms[url.hostname.replace(/^(www|m)\./, '')]
    if (url.protocol !== 'https:' || !platform) fail(400, 'Use a link from Instagram, TikTok, YouTube, X or Pinterest')
    const data = embeds[platform] ? await getJson(embeds[platform] + encodeURIComponent(url.href)).catch(() => null) : null
    return { url: url.href, platform, source: 'link', preview: { title: data?.title, image: data?.thumbnail_url } }
  }

  const text = cleanText(body.text, 120)
  if (!text) fail(400, 'Write your poke text')
  return { text, source: 'text' }
}

router.param('type', (req, res, next, type) => {
  if (!ProfileBlock.schema.path('type').enumValues.includes(type)) fail(404, 'Unknown profile block')
  next()
})

async function refresh(req, res) {
  runInBackground(() => rebuildDeclared(req.userId))
  const completeness = await updateCompleteness(req.userId)
  const block = await ProfileBlock.findOne({ userId: req.userId, type: req.params.type }).select('-items.mediaKey -items.backMediaKey').populate('items.entities items.inferredEntities')
  res.json({ block, completeness })
}

router.get('/tags', (req, res) => res.json({ outfit: styleTags, gallery: galleryTags }))

router.get('/live/start', (req, res) => {
  res.json({ captureToken: jwt.sign({ capture: String(req.userId) }, process.env.JWT_SECRET, { expiresIn: '2m' }) })
})

router.post('/:type/items', upload.fields([{ name: 'file', maxCount: 1 }, { name: 'back', maxCount: 1 }]), async (req, res) => {
  const { type } = req.params
  const block = await ProfileBlock.findOneAndUpdate({ userId: req.userId, type }, {}, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
  if (type !== 'poke' && block.items.length >= (limits[type] || 30)) fail(400, `You can add up to ${limits[type] || 30} items here`)
  const item = await makeItem(type, req)
  if (item.source === 'search' && block.items.some(old => old.entities.some(id => id.equals(item.entities[0])))) fail(400, 'This is already on your profile')
  if (type === 'poke') block.items = []
  block.items.push(item)
  await block.save()
  await refresh(req, res)
})

router.put('/outfit/layout', async (req, res) => {
  const block = await ProfileBlock.findOne({ userId: req.userId, type: 'outfit' })
  const pieces = req.body.items
  if (!block || !Array.isArray(pieces)) fail(400, 'Add an outfit piece first')
  const between = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0))
  for (const piece of pieces) {
    const item = block.items.id(piece?._id)
    if (!item) continue
    item.x = between(piece.x, 0, 100)
    item.y = between(piece.y, 0, 100)
    item.size = between(piece.size, 10, 100)
    item.turn = between(piece.turn, -180, 180)
  }
  const order = pieces.map(piece => String(piece?._id))
  block.items = [...block.items].sort((a, b) => order.indexOf(String(a._id)) - order.indexOf(String(b._id)))
  await block.save()
  res.json({ message: 'Saved' })
})

router.put('/:type/items/:itemId', async (req, res) => {
  const { type, itemId } = req.params
  const block = await ProfileBlock.findOne({ userId: req.userId, type })
  const item = block?.items.id(itemId)
  if (!item) fail(404, 'Item not found')
  if (req.body.text !== undefined) {
    item.text = cleanText(req.body.text, 300)
    if (type === 'prompts') item.inferredEntities = await topicEntities(`${item.text} ${item.transcript || ''}`)
  }
  if (req.body.tags !== undefined && ['outfit', 'gallery'].includes(type)) {
    item.tags = readTags(req.body.tags, type === 'outfit' ? styleTags : galleryTags)
    item.entities = await tagEntities(item.tags)
  }
  await block.save()
  await refresh(req, res)
})

router.delete('/:type/items/:itemId', async (req, res) => {
  const block = await ProfileBlock.findOne({ userId: req.userId, type: req.params.type })
  const item = block?.items.id(req.params.itemId)
  if (!item) fail(404, 'Item not found')
  await deleteFile(item.mediaKey)
  await deleteFile(item.backMediaKey)
  item.deleteOne()
  await block.save()
  await refresh(req, res)
})

router.put('/:type', async (req, res) => {
  const changes = {}
  for (const field of ['visible', 'anonymous']) if (typeof req.body[field] === 'boolean') changes[field] = req.body[field]
  await ProfileBlock.updateOne({ userId: req.userId, type: req.params.type }, changes, { upsert: true, setDefaultsOnInsert: true })
  await refresh(req, res)
})

router.delete('/:type', async (req, res) => {
  const block = await ProfileBlock.findOneAndDelete({ userId: req.userId, type: req.params.type })
  if (block) await Promise.all(block.items.flatMap(item => [item.mediaKey, item.backMediaKey]).map(deleteFile))
  await refresh(req, res)
})

module.exports = router
