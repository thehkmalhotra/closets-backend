import { api } from './api'
import { getBlocks } from './blocks'

export const newUser = {
  status: { loggedIn: false },
  id: '', name: '', lastName: '', day: 12, month: 5, year: 2000, gender: '', pronouns: [], height: 175, unit: 'CM', sexuality: '', ethnicity: [], lookingFor: '', area: '',
  show: { gender: true, pronouns: true, height: true, ethnicity: false, sexuality: false, lookingFor: true, area: true },
  meet: [], minAge: 20, maxAge: 28, distance: 40, relationship: '', dealbreakers: [],
  blocks: {}, later: [], popups: true, saved: [], chats: [], likes: [], sent: []
}

// Turns the profile from the backend into the "user" that the pages use
function getUser({ profile, blocks, completeness }) {
  const { visibility, preferences } = profile
  const birthday = profile.dateOfBirth ? new Date(profile.dateOfBirth) : null
  return {
    id: 'MIA-' + profile.userId.slice(-5).toUpperCase(),
    name: profile.firstName || '',
    lastName: profile.lastName || '',
    ...(birthday && { day: birthday.getUTCDate(), month: birthday.getUTCMonth() + 1, year: birthday.getUTCFullYear() }),
    gender: profile.gender || '',
    pronouns: profile.pronouns,
    height: profile.height || newUser.height,
    unit: profile.heightUnit === 'ft' ? 'FT' : 'CM',
    sexuality: profile.sexuality || '',
    ethnicity: profile.ethnicity,
    lookingFor: profile.intent || '',
    relationship: profile.relationshipType || '',
    area: profile.city || '',
    show: { ...visibility, lookingFor: visibility.intent, area: visibility.city },
    meet: preferences.interestedIn.length === 3 ? [] : preferences.interestedIn.map((name) => ({ Woman: 'Women', Man: 'Men' })[name] || name),
    ...(profile.relationshipType && { minAge: preferences.ageMin, maxAge: preferences.ageMax, distance: preferences.maxDistance }),
    dealbreakers: profile.dealbreakers,
    discoverable: profile.discoverable,
    anonymousDiscovery: profile.anonymousDiscovery,
    notifications: profile.notifications,
    saved: profile.saved,
    active: completeness.active,
    blocks: getBlocks(blocks, profile)
  }
}

// What each sign-up step saves
export function saveStep(number, user, place) {
  const save = (body) => api('/profile', 'PUT', body)
  const visibility = { gender: user.show.gender, pronouns: user.show.pronouns, height: user.show.height, ethnicity: user.show.ethnicity, sexuality: user.show.sexuality, intent: user.show.lookingFor, city: user.show.area }
  if (number === 4) return save({ dateOfBirth: new Date(Date.UTC(user.year, user.month - 1, user.day)) })
  if (number === 5) return save({ firstName: user.name, lastName: user.lastName })
  if (number === 6) return save({ gender: user.gender, pronouns: user.pronouns, visibility })
  if (number === 7) return save({ height: user.height, heightUnit: user.unit.toLowerCase() })
  if (number === 8) return save({ sexuality: user.sexuality, ethnicity: user.ethnicity, visibility })
  if (number === 9) return save({ intent: user.lookingFor })
  if (number === 10) return place && save(place)
  if (number === 11) return save({ visibility })
  if (number === 12) return savePreferences(user)
  if (number === 13) return save({ relationshipType: user.relationship, dealbreakers: user.dealbreakers })
}

export function savePreferences(user) {
  const names = { Women: 'Woman', Men: 'Man', Nonbinary: 'Nonbinary' }
  const meet = user.meet.length > 0 ? user.meet : Object.keys(names)
  return api('/profile/preferences', 'PUT', { interestedIn: meet.map((name) => names[name]), ageMin: user.minAge, ageMax: user.maxAge, maxDistance: user.distance })
}

function getWhen(date) {
  const minutes = Math.floor((Date.now() - new Date(date)) / 60000)
  if (minutes < 1) return 'Now'
  if (minutes < 60) return minutes + ' min'
  if (minutes < 1440) return Math.floor(minutes / 60) + ' h'
  return minutes < 2880 ? 'Yesterday' : new Date(date).toLocaleDateString([], { day: 'numeric', month: 'short' })
}

export const things = { live: 'live photo', outfit: 'outfit', music: 'playlist', prompts: 'answer', movies: 'films', books: 'bookshelf', places: 'places', gallery: 'photos', social: 'saved post', poke: 'poke' }

function getLikeText({ action, context, message }) {
  const words = { like: 'Liked', double_like: 'Double liked', comment: 'Commented on', message: 'Wrote about', poke: 'Poked' }[action]
  const thing = !context ? 'profile' : context.title.startsWith('Whole ') ? things[context.type] : things[context.type] + ': ' + context.title
  if (action === 'poke') return 'Poked you' + (message ? ': “' + message + '”' : '')
  return words + ' your ' + thing + (message ? ': “' + message + '”' : '')
}

// Matches, chats and likes. The app asks for these every few seconds.
export async function loadNews() {
  const [matches, incoming, notifications] = await Promise.all([api('/matches'), api('/interactions/incoming'), api('/notifications')])
  return {
    chats: matches.map((match) => ({
      id: match._id, personId: match.person.userId, name: match.person.firstName, photo: match.person.photo, online: match.person.online,
      unread: match.unread, archived: match.archived, text: match.lastMessage, mine: match.mine, when: getWhen(match.lastMessageAt)
    })),
    likes: incoming.map(({ person, interactions, createdAt }) => ({
      id: interactions[0]._id, personId: person.userId, name: person.firstName, age: person.age, photo: person.photo, text: getLikeText(interactions[0]),
      day: new Date(createdAt).toDateString() === new Date().toDateString() ? 'today' : 'earlier'
    })),
    news: notifications.list.map((item) => ({ id: item._id, text: item.text, link: item.link, read: item.read, when: getWhen(item.createdAt) }))
  }
}

export async function loadUser() {
  const status = await api('/auth/me')
  if (!status.loggedIn || status.missing) return { status }
  const [profile, news, sent] = await Promise.all([api('/profile'), loadNews(), api('/interactions/sent')])
  return { status, ...getUser(profile), ...news, sent }
}
