const Entity = require('../models/Entity')
const { fail } = require('./helpers')

async function getJson(url) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'node-dating-app' }, signal: AbortSignal.timeout(7000) })
    if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`)
    return await res.json()
  } catch (error) {
    console.error('Search failed:', error.message)
    fail(502, 'Search is not available right now')
  }
}

async function searchSongs(text) {
  const data = await getJson(`https://itunes.apple.com/search?entity=song&limit=8&term=${encodeURIComponent(text)}`)
  return data.results.map(song => ({
    kind: 'song', externalId: `itunes:${song.trackId}`, title: song.trackName, creator: song.artistName,
    image: song.artworkUrl100?.replace('100x100', '400x400'), year: song.releaseDate?.slice(0, 4), genres: [song.primaryGenreName].filter(Boolean)
  }))
}

async function searchArtists(text) {
  const data = await getJson(`https://itunes.apple.com/search?entity=musicArtist&limit=8&term=${encodeURIComponent(text)}`)
  return data.results.map(artist => ({
    kind: 'artist', externalId: `itunes:${artist.artistId}`, title: artist.artistName, creator: artist.artistName, genres: [artist.primaryGenreName].filter(Boolean)
  }))
}

async function getMovies(query) {
  if (!process.env.OMDB_API_KEY) fail(503, 'Add OMDB_API_KEY to the backend .env file to search movies')
  return getJson(`https://www.omdbapi.com/?apikey=${process.env.OMDB_API_KEY}&${query}`)
}

async function searchMovies(text) {
  const data = await getMovies(`type=movie&s=${encodeURIComponent(text)}`)
  return (data.Search || []).slice(0, 8).map(movie => ({
    kind: 'movie', externalId: `imdb:${movie.imdbID}`, title: movie.Title, year: movie.Year,
    image: movie.Poster === 'N/A' ? undefined : movie.Poster
  }))
}

async function addMovieDetails(entity) {
  if (entity.genres.length || !entity.externalId.startsWith('imdb:')) return
  const movie = await getMovies(`i=${entity.externalId.replace('imdb:', '')}`).catch(() => null)
  if (movie?.Response !== 'True') return
  entity.genres = movie.Genre.split(', ').filter(genre => genre !== 'N/A')
  if (movie.Director !== 'N/A') entity.creator = movie.Director
  await entity.save()
}

async function searchBooks(text) {
  if (!process.env.GOOGLE_BOOKS_API_KEY) fail(503, 'Add GOOGLE_BOOKS_API_KEY to the backend .env file to search books')
  const params = new URLSearchParams({ q: text, maxResults: 20, printType: 'books', key: process.env.GOOGLE_BOOKS_API_KEY })
  const data = await getJson(`https://www.googleapis.com/books/v1/volumes?${params}`)
  return (data.items || []).filter(book => book.volumeInfo.imageLinks?.thumbnail).map(({ id, volumeInfo }) => ({
    kind: 'book', externalId: `google:${id}`, title: volumeInfo.title, creator: volumeInfo.authors?.[0], year: volumeInfo.publishedDate?.slice(0, 4),
    image: volumeInfo.imageLinks.thumbnail.replace('http://', 'https://'), genres: volumeInfo.categories || []
  }))
}

async function here(url, params) {
  if (!process.env.HERE_API_KEY) fail(503, 'Add HERE_API_KEY to the backend .env file to search places')
  return (await getJson(`${url}?${new URLSearchParams({ ...params, apiKey: process.env.HERE_API_KEY })}`)).items || []
}

async function searchPlaces(text, profile) {
  if (!profile?.location?.coordinates) fail(400, 'Add your location first')
  const [lng, lat] = profile.location.coordinates
  const places = await here('https://discover.search.hereapi.com/v1/discover', { q: text, at: `${lat},${lng}`, limit: 10 })
  return places.map(place => ({
    kind: 'place', externalId: `here:${place.id}`, title: place.title, address: place.address.label,
    coordinates: [place.position.lng, place.position.lat], genres: place.categories?.[0] ? [place.categories[0].name] : []
  }))
}

const cityName = address => address.district || address.city || address.county

async function findAddresses(text) {
  const places = await here('https://geocode.search.hereapi.com/v1/geocode', { q: text, limit: 5 })
  return places.map(place => ({ label: place.address.label, city: cityName(place.address), coordinates: [place.position.lng, place.position.lat] }))
}

async function findCity(lat, lng) {
  const [place] = await here('https://revgeocode.search.hereapi.com/v1/revgeocode', { at: `${lat},${lng}`, limit: 1 })
  return place && cityName(place.address)
}

async function saveEntity(entity) {
  const { kind, externalId } = entity
  return Entity.findOneAndUpdate({ kind, externalId }, { $set: entity }, { upsert: true, returnDocument: 'after', runValidators: true })
}

const searches = { song: searchSongs, artist: searchArtists, movie: searchMovies, book: searchBooks, place: searchPlaces }

module.exports = { searches, addMovieDetails, saveEntity, findAddresses, findCity, getJson }
