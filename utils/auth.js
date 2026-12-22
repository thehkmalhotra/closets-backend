const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const Profile = require('../models/Profile')
const Code = require('../models/Code')
const { fail } = require('./helpers')

const testCode = '000000'
const isDemo = () => process.env.DEMO_MODE === 'true'
const isSecure = () => process.env.FRONTEND_URL.startsWith('https')
const cookieOptions = () => ({ httpOnly: true, sameSite: 'lax', secure: isSecure(), path: '/' })

async function setLogin(res, user) {
  const sid = crypto.randomUUID()
  const session = { sid, expiresAt: new Date(Date.now() + 30 * 86400000) }
  await User.updateOne({ _id: user._id }, { $push: { sessions: { $each: [session], $slice: -5 } } })
  const token = jwt.sign({ id: user._id, sid }, process.env.JWT_SECRET, { expiresIn: '30d' })
  res.cookie('token', token, { ...cookieOptions(), maxAge: 30 * 86400000 })
}

function clearLogin(res) {
  res.clearCookie('token', cookieOptions())
}

async function findUser(req) {
  try {
    const { id, sid } = jwt.verify(req.cookies.token, process.env.JWT_SECRET)
    if (!id || !sid) return null
    req.sid = sid
    return await User.findOne({ _id: id, status: 'active', 'sessions.sid': sid })
  } catch {
    return null
  }
}

function getMissing(user) {
  if (!user.phone) return 'phone'
  if (!user.email) return 'email'
  return null
}

async function login(req, res, next) {
  req.user = await findUser(req)
  if (!req.user) fail(401, 'Please log in')
  req.userId = req.user._id
  next()
}

async function auth(req, res, next) {
  req.user = await findUser(req)
  if (!req.user) fail(401, 'Please log in')
  req.userId = req.user._id
  const missing = getMissing(req.user)
  if (missing) return res.status(403).json({ message: `Please verify your ${missing}`, missing })
  await Profile.updateOne({ userId: req.userId }, { lastActive: new Date() }, { upsert: true, setDefaultsOnInsert: true })
  next()
}

function cleanContact(value) {
  const text = String(value || '').trim().toLowerCase()
  if (text.includes('@')) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) fail(400, 'Enter a valid email')
    return { email: text }
  }
  const phone = text.replace(/[^0-9+]/g, '')
  if (!/^\+[0-9]{8,15}$/.test(phone)) fail(400, 'Enter a valid phone number with the country code')
  return { phone }
}

async function sendCode(contact) {
  if (!isDemo()) fail(503, 'SMS and email codes are not connected yet')
  await Code.findOneAndReplace({ contact }, { contact, code: testCode }, { upsert: true })
  return { message: 'Code sent', testCode }
}

async function checkCode(contact, value) {
  const saved = await Code.findOneAndUpdate({ contact, attempts: { $lt: 5 } }, { $inc: { attempts: 1 } })
  if (!saved) fail(400, 'This code expired. Ask for a new one')
  if (String(value) !== saved.code) fail(400, 'Wrong code')
  await saved.deleteOne()
}

module.exports = { isDemo, isSecure, setLogin, clearLogin, findUser, getMissing, login, auth, cleanContact, sendCode, checkCode }
