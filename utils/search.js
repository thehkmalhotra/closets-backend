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
  const data = await getJson(`https://openlibrary.org/search.json?limit=8&fields=key,title,author_name,cover_i,first_publish_year,subject&q=${encodeURIComponent(text)}`)
  return data.docs.map(book => ({
    kind: 'book', externalId: `openlibrary:${book.key}`, title: book.title, creator: book.author_name?.[0], year: book.first_publish_year,
    image: book.cover_i ? `https://covers.openlibrary.org/b/id/${book.cover_i}-L.jpg` : undefined,
    genres: (book.subject || []).slice(0, 4)
  }))
}

async function searchPlaces(text) {
  const data = await getJson(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=8&q=${encodeURIComponent(text)}`)
  return data.filter(place => place.name).map(place => ({
    kind: 'place', externalId: `osm:${place.osm_type}${place.osm_id}`, title: place.name, address: place.display_name,
    coordinates: [Number(place.lon), Number(place.lat)], genres: [place.type.replaceAll('_', ' ')]
  }))
}

const cityName = address => address.suburb || address.city_district || address.neighbourhood || address.city || address.town || address.village || address.county

async function findAddress(text) {
  const data = await getJson(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&q=${encodeURIComponent(text)}`)
  if (!data.length) fail(400, 'We could not find this address')
  return { city: cityName(data[0].address) || text, coordinates: [Number(data[0].lon), Number(data[0].lat)] }
}

async function findCity(lat, lng) {
  const data = await getJson(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&lat=${lat}&lon=${lng}`)
  return cityName(data.address || {})
}

async function saveEntity(entity) {
  const { kind, externalId } = entity
  return Entity.findOneAndUpdate({ kind, externalId }, { $set: entity }, { upsert: true, returnDocument: 'after', runValidators: true })
}

const searches = { song: searchSongs, artist: searchArtists, movie: searchMovies, book: searchBooks, place: searchPlaces }

module.exports = { searches, addMovieDetails, saveEntity, findAddress, findCity, getJson }
