const router = require('express').Router()
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const ProfileBlock = require('../models/ProfileBlock')
const updateCompleteness = require('../utils/completeness')
const services = require('../utils/music')
const { auth } = require('../utils/auth')
const { saveEntity } = require('../utils/search')
const { rebuildDeclared } = require('../utils/interests')
const { fail, runInBackground } = require('../utils/helpers')

router.param('provider', (req, res, next, provider) => {
  if (!Object.hasOwn(services, provider)) fail(404, 'Unknown music service')
  if (req.method !== 'DELETE' && !services[provider].isReady()) fail(503, `Add your ${provider} keys to the backend .env file`)
  req.service = services[provider]
  next()
})

async function sync(userId, provider) {
  const user = await User.findById(userId).select('+musicTokens')
  const token = user.musicTokens?.[provider]
  if (!token) fail(400, `Connect ${provider} first`)
  const { items, newToken } = await services[provider].getItems(token)
  const unique = Object.values(Object.fromEntries(items.map(item => [item.kind + item.externalId, item])))
  const entities = await Promise.all(unique.map(saveEntity))

  const block = await ProfileBlock.findOneAndUpdate({ userId, type: 'music' }, {}, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
  block.items = block.items.filter(item => item.source !== provider)
  const old = block.items.map(item => String(item.entities[0]))
  entities.filter(entity => !old.includes(String(entity._id))).forEach(entity => block.items.push({ entities: [entity._id], source: provider }))
  await block.save()

  const changes = { $addToSet: { connectedMusic: provider } }
  if (newToken) changes.$set = { [`musicTokens.${provider}`]: newToken }
  await User.updateOne({ _id: userId }, changes)
  await updateCompleteness(userId)
  runInBackground(() => rebuildDeclared(userId))
  return entities
}

const saveToken = (userId, provider, token) => User.updateOne({ _id: userId }, { [`musicTokens.${provider}`]: token })

router.get('/', auth, (req, res) => {
  res.json(Object.keys(services).map(name => ({ name, ready: services[name].isReady(), connected: req.user.connectedMusic.includes(name) })))
})

router.get('/apple/token', auth, (req, res) => {
  if (!services.apple.isReady()) fail(503, 'Add your Apple Music keys to the backend .env file')
  res.json({ developerToken: services.apple.getDeveloperToken() })
})

router.post('/apple/connect', auth, async (req, res) => {
  const { musicUserToken } = req.body
  if (!musicUserToken || typeof musicUserToken !== 'string') fail(400, 'Apple Music did not give us access')
  await saveToken(req.userId, 'apple', musicUserToken)
  res.json(await sync(req.userId, 'apple'))
})

router.get('/:provider/login', auth, (req, res) => {
  if (!req.service.getUrl) fail(404, 'Unknown music service')
  res.json({ url: req.service.getUrl(jwt.sign({ music: String(req.userId) }, process.env.JWT_SECRET, { expiresIn: '10m' })) })
})

router.get('/:provider/callback', async (req, res) => {
  const { provider } = req.params
  try {
    const userId = jwt.verify(String(req.query.state), process.env.JWT_SECRET).music
    if (!userId || !req.query.code || !req.service.connect) throw new Error('Not allowed')
    await saveToken(userId, provider, await req.service.connect(String(req.query.code)))
    await sync(userId, provider)
    res.redirect(`${process.env.FRONTEND_URL}/editprofile?music=ok`)
  } catch (error) {
    console.error('Music:', error.message)
    res.redirect(`${process.env.FRONTEND_URL}/editprofile?music=error`)
  }
})

router.post('/:provider/sync', auth, async (req, res) => res.json(await sync(req.userId, req.params.provider)))

router.delete('/:provider', auth, async (req, res) => {
  const { provider } = req.params
  await ProfileBlock.updateOne({ userId: req.userId, type: 'music' }, { $pull: { items: { source: provider } } })
  await User.updateOne({ _id: req.userId }, { $pull: { connectedMusic: provider }, $unset: { [`musicTokens.${provider}`]: 1 } })
  runInBackground(() => rebuildDeclared(req.userId))
  res.json({ message: 'Disconnected' })
})

module.exports = router
