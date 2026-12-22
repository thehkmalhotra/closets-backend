const router = require('express').Router()
const Profile = require('../models/Profile')
const { searches, saveEntity } = require('../utils/search')
const { fail, cleanText } = require('../utils/helpers')

router.get('/search', async (req, res) => {
  const search = searches[String(req.query.kind)]
  const text = cleanText(req.query.q, 80)
  if (!search || !text) fail(400, 'Type something to search')
  const results = {}
  for (const entity of await search(text, await Profile.findOne({ userId: req.userId }))) results[entity.externalId] = entity
  res.json(await Promise.all(Object.values(results).map(saveEntity)))
})

router.post('/', async (req, res) => {
  const kind = String(req.body.kind)
  const title = cleanText(req.body.title, 90)
  if (!title || !['song', 'artist', 'playlist', 'movie', 'book', 'place'].includes(kind)) fail(400, 'Give it a title')
  res.status(201).json(await saveEntity({ kind, title, externalId: `manual:${title.toLowerCase()}` }))
})

module.exports = router
