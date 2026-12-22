require('dotenv').config()
const mongoose = require('mongoose')
const User = require('./models/User')
const Profile = require('./models/Profile')
const ProfileBlock = require('./models/ProfileBlock')
const Interest = require('./models/Interest')
const Interaction = require('./models/Interaction')
const updateCompleteness = require('./utils/completeness')
const { saveEntity } = require('./utils/search')
const { rebuildDeclared } = require('./utils/interests')

const entities = {
  songs: [
    ['Space Song', 'Beach House', 'Alternative'], ['Myth', 'Beach House', 'Alternative'], ['Show Me How', 'Men I Trust', 'Alternative'],
    ['Pink + White', 'Frank Ocean', 'R&B/Soul'], ['Nights', 'Frank Ocean', 'R&B/Soul'], ['Dreams', 'Fleetwood Mac', 'Rock']
  ].map(([title, creator, genre]) => ({ kind: 'song', title, creator, genres: [genre] })),
  movies: [
    ['Before Sunrise', '1995', 'Romance'], ['In the Mood for Love', '2000', 'Romance'], ['Perfect Days', '2023', 'Drama'],
    ['Arrival', '2016', 'Science Fiction'], ['Interstellar', '2014', 'Science Fiction'], ['The Grand Budapest Hotel', '2014', 'Comedy']
  ].map(([title, year, genre]) => ({ kind: 'movie', title, year, genres: [genre] })),
  books: [
    ['Just Kids', 'Patti Smith', 'Memoir'], ['The Creative Act', 'Rick Rubin', 'Art'], ['Ways of Seeing', 'John Berger', 'Art'],
    ['Dune', 'Frank Herbert', 'Science Fiction'], ['The Design of Everyday Things', 'Don Norman', 'Design'], ['Norwegian Wood', 'Haruki Murakami', 'Romance']
  ].map(([title, creator, genre]) => ({ kind: 'book', title, creator, genres: [genre] })),
  places: [
    ['Tempelhofer Feld', 'park'], ['Hamburger Bahnhof', 'museum'], ['Markthalle Neun', 'marketplace'],
    ['Mauerpark', 'park'], ['Berghain', 'nightclub'], ['Museum Island', 'museum']
  ].map(([title, genre]) => ({ kind: 'place', title, genres: [genre] })),
  styles: ['vintage', 'minimal', 'streetwear', 'casual', 'alternative', 'luxury'].map(title => ({ kind: 'style', title, genres: ['fashion'] })),
  trips: ['food', 'restaurants', 'beaches', 'mountains', 'cities', 'travel'].map(title => ({ kind: ['food', 'restaurants'].includes(title) ? 'food' : 'travel', title, genres: [['food', 'restaurants'].includes(title) ? 'food' : 'travel'] }))
}

const people = [
  ['Lea', 'Woman', 27, 'Illustrator'], ['Noah', 'Man', 26, 'Photographer'], ['Alex', 'Nonbinary', 25, 'Barista'],
  ['Zoe', 'Woman', 24, 'Chef & climber'], ['Leo', 'Man', 29, 'Product designer'], ['Emma', 'Woman', 28, 'Architect'],
  ['Ben', 'Man', 31, 'Music teacher'], ['Nora', 'Woman', 30, 'Journalist'], ['Sam', 'Nonbinary', 27, 'Dancer'],
  ['Maya', 'Woman', 23, 'Film student'], ['Jonas', 'Man', 28, 'Bike mechanic'], ['Isla', 'Woman', 26, 'Bookseller']
]

const pokes = ['Tell me your worst joke', 'Coffee or techno?', 'Ask me about my plants']
const prompts = ['Teaching someone how to cook and they light up', 'Finding a tiny cinema on a rainy day', 'A long hike and a good book']

async function seed() {
  await mongoose.connect(process.env.MONGO_URI)
  const old = (await User.find({ email: /@demo\.local$/ })).map(user => user._id)
  await Promise.all([Profile, ProfileBlock, Interest].map(model => model.deleteMany({ userId: { $in: old } })))
  await Interaction.deleteMany({ $or: [{ from: { $in: old } }, { to: { $in: old } }] })
  await User.deleteMany({ _id: { $in: old } })

  const saved = {}
  for (const type in entities) {
    saved[type] = []
    for (const entity of entities[type]) saved[type].push(await saveEntity({ ...entity, externalId: ['style', 'food', 'travel'].includes(entity.kind) ? entity.title : `demo:${entity.title}` }))
  }

  const [lat = 52.52, lng = 13.38] = process.argv.slice(2, 4).map(Number)
  const city = process.argv[4] || 'Berlin Mitte'
  const photo = name => `${process.env.FRONTEND_URL}/assets/${name}.jpg`

  for (const [i, [firstName, gender, age, job]] of people.entries()) {
    const user = await User.create({ email: `${firstName.toLowerCase()}@demo.local`, phone: `+49170000${1000 + i}` })
    const userId = user._id
    await Profile.create({
      userId, firstName, gender, job, city, height: 162 + i * 2, sexuality: 'Bisexual', relationshipType: 'Monogamy', visibility: { job: true }, intent: i % 2 ? 'Long-term relationship' : 'Life partner',
      pronouns: { Woman: ['she', 'her'], Man: ['he', 'him'], Nonbinary: ['they', 'them'] }[gender],
      dateOfBirth: new Date(Date.UTC(new Date().getUTCFullYear() - age, 0, 1)),
      location: { type: 'Point', coordinates: [lng + i * 0.008, lat + i * 0.004] }
    })
    const pick = type => [0, 1, 2].map(n => ({ entities: [saved[type][(i + n) % 6]._id], source: 'search' }))
    const style = saved.styles[i % 6]
    const trip = saved.trips[i % 6]
    await ProfileBlock.create([
      { userId, type: 'outfit', items: [{ image: photo('outfit'), tags: [style.title], entities: [style._id], source: 'upload' }] },
      { userId, type: 'music', items: pick('songs') },
      { userId, type: 'movies', items: pick('movies') },
      { userId, type: 'live', items: [{ image: photo(i % 2 ? 'portrait' : 'live'), source: 'camera', capturedAt: new Date() }] },
      { userId, type: 'books', items: pick('books') },
      { userId, type: 'places', items: pick('places') },
      { userId, type: 'gallery', items: [{ image: photo(i % 2 ? 'food' : 'place'), tags: [trip.title], entities: [trip._id], source: 'upload' }] },
      { userId, type: 'prompts', items: [{ prompt: "I'm in my element when", text: prompts[i % 3], source: 'text' }] },
      { userId, type: 'poke', items: [{ text: pokes[i % 3], source: 'text' }] }
    ])
    await updateCompleteness(userId)
    await rebuildDeclared(userId)
  }

  console.log(`Added 12 demo people in ${city}. Log in with lea@demo.local and the code 000000`)
  await mongoose.disconnect()
}

seed()
