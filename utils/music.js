const jwt = require('jsonwebtoken')
const { fail } = require('./helpers')

const redirectUrl = name => `${process.env.BASE_URL || process.env.FRONTEND_URL + '/api'}/music/${name}/callback`

async function getJson(url, options) {
  const res = await fetch(url, options)
  if (!res.ok) {
    console.error(`${new URL(url).host} answered ${res.status}`)
    fail(502, 'The music service did not answer. Please connect it again')
  }
  return res.json()
}

const postForm = (url, fields, headers) => getJson(url, { method: 'POST', headers, body: new URLSearchParams(fields) })
const cover = artwork => artwork?.url?.replace('{w}', '300').replace('{h}', '300')

const spotifyHeaders = () => ({
  Authorization: 'Basic ' + Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString('base64')
})
const googleKeys = () => ({ client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET })

const spotify = {
  isReady: () => Boolean(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET),
  getUrl: state => 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
    client_id: process.env.SPOTIFY_CLIENT_ID, response_type: 'code', redirect_uri: redirectUrl('spotify'), scope: 'playlist-read-private user-top-read', state
  }),
  async connect(code) {
    const fields = { grant_type: 'authorization_code', code, redirect_uri: redirectUrl('spotify') }
    return (await postForm('https://accounts.spotify.com/api/token', fields, spotifyHeaders())).refresh_token
  },
  async getItems(refreshToken) {
    const login = await postForm('https://accounts.spotify.com/api/token', { grant_type: 'refresh_token', refresh_token: refreshToken }, spotifyHeaders())
    const get = path => getJson(`https://api.spotify.com/v1/me/${path}`, { headers: { Authorization: `Bearer ${login.access_token}` } })
    const [songs, artists, lists] = await Promise.all([get('top/tracks?limit=10'), get('top/artists?limit=5'), get('playlists?limit=10')])
    const items = [
      ...songs.items.map(song => ({ kind: 'song', externalId: `spotify:${song.id}`, title: song.name, creator: song.artists[0]?.name, image: song.album?.images?.[0]?.url, url: song.external_urls?.spotify })),
      ...artists.items.map(artist => ({ kind: 'artist', externalId: `spotify:${artist.id}`, title: artist.name, creator: artist.name, image: artist.images?.[0]?.url, genres: artist.genres || [], url: artist.external_urls?.spotify })),
      ...lists.items.filter(Boolean).map(list => ({ kind: 'playlist', externalId: `spotify:${list.id}`, title: list.name, image: list.images?.[0]?.url, url: list.external_urls?.spotify }))
    ]
    return { items, newToken: login.refresh_token }
  }
}

const youtube = {
  isReady: () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  getUrl: state => 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirectUrl('youtube'), response_type: 'code',
    scope: 'https://www.googleapis.com/auth/youtube.readonly', access_type: 'offline', prompt: 'consent', state
  }),
  async connect(code) {
    const fields = { grant_type: 'authorization_code', code, redirect_uri: redirectUrl('youtube'), ...googleKeys() }
    return (await postForm('https://oauth2.googleapis.com/token', fields)).refresh_token
  },
  async getItems(refreshToken) {
    const login = await postForm('https://oauth2.googleapis.com/token', { grant_type: 'refresh_token', refresh_token: refreshToken, ...googleKeys() })
    const lists = await getJson('https://www.googleapis.com/youtube/v3/playlists?part=snippet&mine=true&maxResults=20', { headers: { Authorization: `Bearer ${login.access_token}` } })
    const items = lists.items.map(list => ({
      kind: 'playlist', externalId: `youtube:${list.id}`, title: list.snippet.title, image: list.snippet.thumbnails?.high?.url || list.snippet.thumbnails?.default?.url,
      url: `https://music.youtube.com/playlist?list=${list.id}`
    }))
    return { items }
  }
}

const apple = {
  isReady: () => Boolean(process.env.APPLE_MUSIC_KEY_ID && process.env.APPLE_MUSIC_TEAM_ID && process.env.APPLE_MUSIC_PRIVATE_KEY),
  getDeveloperToken: () => jwt.sign({}, process.env.APPLE_MUSIC_PRIVATE_KEY.replaceAll('\\n', '\n'), {
    algorithm: 'ES256', keyid: process.env.APPLE_MUSIC_KEY_ID, issuer: process.env.APPLE_MUSIC_TEAM_ID, expiresIn: '12h'
  }),
  async getItems(userToken) {
    const headers = { Authorization: `Bearer ${apple.getDeveloperToken()}`, 'Music-User-Token': userToken }
    const get = path => getJson(`https://api.music.apple.com/v1/me/library/${path}`, { headers })
    const [songs, lists] = await Promise.all([get('songs?limit=10'), get('playlists?limit=10')])
    const items = [
      ...songs.data.map(({ id, attributes }) => ({
        kind: 'song', externalId: `itunes:${attributes.playParams?.catalogId || id}`, title: attributes.name, creator: attributes.artistName, image: cover(attributes.artwork),
        genres: (attributes.genreNames || []).filter(genre => genre !== 'Music')
      })),
      ...lists.data.map(({ id, attributes }) => ({ kind: 'playlist', externalId: `apple:${id}`, title: attributes.name, image: cover(attributes.artwork) }))
    ]
    return { items }
  }
}

module.exports = { spotify, youtube, apple }
