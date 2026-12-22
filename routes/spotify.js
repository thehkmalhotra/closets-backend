const router = require('express').Router()
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const ProfileBlock = require('../models/ProfileBlock')
const updateCompleteness = require('../utils/completeness')
const { auth } = require('../utils/auth')
const { saveEntity } = require('../utils/search')
const { rebuildDeclared } = require('../utils/interests')
const { fail, runInBackground } = require('../utils/helpers')

async function getSpotify(path, token) {
  const res = await fetch(`https://api.spotify.com/v1/${path}`, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) fail(502, 'Spotify did not answer')
  return (await res.json()).items.filter(Boolean)
}

router.get('/connect', auth, (req, res) => {
  if (!process.env.SPOTIFY_CLIENT_ID) fail(503, 'Add your Spotify keys to the backend .env file')
  const query = new URLSearchParams({
    client_id: process.env.SPOTIFY_CLIENT_ID,
    response_type: 'code',
    redirect_uri: process.env.SPOTIFY_REDIRECT_URI,
    scope: 'user-top-read playlist-read-private',
    state: jwt.sign({ spotify: String(req.userId) }, process.env.JWT_SECRET, { expiresIn: '10m' })
  })
  res.json({ url: `https://accounts.spotify.com/authorize?${query}` })
})

router.get('/callback', async (req, res) => {
  const back = `${process.env.FRONTEND_URL}/editprofile`
  if (req.query.error) return res.redirect(back)
  let userId
  try {
    userId = jwt.verify(String(req.query.state), process.env.JWT_SECRET).spotify
  } catch {
    fail(400, 'Please connect Spotify again')
  }
  if (!userId) fail(400, 'Please connect Spotify again')

  const answer = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString('base64') },
    body: new URLSearchParams({ grant_type: 'authorization_code', code: String(req.query.code), redirect_uri: process.env.SPOTIFY_REDIRECT_URI })
  })
  if (!answer.ok) fail(502, 'Spotify did not answer')
  const { access_token: token } = await answer.json()

  const songs = (await getSpotify('me/top/tracks?limit=10', token)).map(song => ({
    kind: 'song', externalId: `spotify:${song.id}`, title: song.name, creator: song.artists[0]?.name, image: song.album?.images?.[0]?.url
  }))
  const artists = (await getSpotify('me/top/artists?limit=5', token)).map(artist => ({
    kind: 'artist', externalId: `spotify:${artist.id}`, title: artist.name, creator: artist.name, image: artist.images?.[0]?.url, genres: artist.genres || []
  }))
  const playlists = (await getSpotify('me/playlists?limit=3', token)).map(list => ({
    kind: 'playlist', externalId: `spotify:${list.id}`, title: list.name, image: list.images?.[0]?.url
  }))
  const entities = await Promise.all([...songs, ...artists, ...playlists].map(saveEntity))

  const block = await ProfileBlock.findOneAndUpdate({ userId, type: 'music' }, {}, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true })
  block.items = block.items.filter(item => item.source !== 'spotify')
  entities.forEach(entity => block.items.push({ entities: [entity._id], source: 'spotify' }))
  await block.save()
  await User.updateOne({ _id: userId }, { spotifyConnected: true })
  await updateCompleteness(userId)
  runInBackground(() => rebuildDeclared(userId))
  res.redirect(back)
})

router.delete('/', auth, async (req, res) => {
  await ProfileBlock.updateOne({ userId: req.userId, type: 'music' }, { $pull: { items: { source: 'spotify' } } })
  await User.updateOne({ _id: req.userId }, { spotifyConnected: false })
  runInBackground(() => rebuildDeclared(req.userId))
  res.json({ message: 'Spotify disconnected' })
})

module.exports = router
