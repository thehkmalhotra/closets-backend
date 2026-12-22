const Notification = require('../models/Notification')
const Profile = require('../models/Profile')

const bannedWords = ['kill yourself', 'escort service', 'cashapp', 'onlyfans', 'send nudes']

function fail(status, message) {
  const error = new Error(message)
  error.status = status
  throw error
}

function cleanText(value, max = 1000) {
  const text = String(value || '').trim()
  if (text.length > max) fail(400, `Text can have up to ${max} characters`)
  if (bannedWords.some(word => text.toLowerCase().includes(word))) fail(400, 'This text breaks our community rules')
  return text
}

function getAge(date) {
  if (!date) return null
  const now = new Date()
  const birth = new Date(date)
  let age = now.getUTCFullYear() - birth.getUTCFullYear()
  const birthday = Date.UTC(now.getUTCFullYear(), birth.getUTCMonth(), birth.getUTCDate())
  if (now.getTime() < birthday) age--
  return age
}

function distanceKm(a, b) {
  const [lng1, lat1] = a.map(n => n * Math.PI / 180)
  const [lng2, lat2] = b.map(n => n * Math.PI / 180)
  const h = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lng2 - lng1) / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(h))
}

let queue = Promise.resolve()

function runInOrder(job) {
  const result = queue.then(job)
  queue = result.catch(() => {})
  return result
}

function runInBackground(job) {
  runInOrder(job).catch(console.error)
}

async function notify(userId, type, text, link) {
  const profile = await Profile.findOne({ userId })
  if (profile?.notifications[type]) await Notification.create({ userId, type, text, link })
}

module.exports = { fail, cleanText, getAge, distanceKm, runInOrder, runInBackground, notify }
