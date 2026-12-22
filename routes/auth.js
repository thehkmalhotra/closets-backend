const router = require('express').Router()
const { rateLimit } = require('express-rate-limit')
const User = require('../models/User')
const Profile = require('../models/Profile')
const social = require('../utils/social')
const { fail } = require('../utils/helpers')
const { isDemo, isSecure, setLogin, clearLogin, findUser, getMissing, login, cleanContact, sendCode, checkCode } = require('../utils/auth')

router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: isDemo() ? 1000 : 50, message: { message: 'Too many tries. Please wait a few minutes' } }))

async function getStatus(user) {
  const profile = await Profile.findOne({ userId: user._id })
  return { loggedIn: true, missing: getMissing(user), onboarded: Boolean(profile?.firstName) }
}

router.get('/me', async (req, res) => {
  const user = await findUser(req)
  res.json(user ? await getStatus(user) : { loggedIn: false })
})

router.post('/code', async (req, res) => {
  const contact = cleanContact(req.body.contact)
  res.json(await sendCode(contact.email || contact.phone))
})

router.post('/verify', async (req, res) => {
  const contact = cleanContact(req.body.contact)
  await checkCode(contact.email || contact.phone, req.body.code)
  const user = await User.findOne(contact) || await User.create(contact)
  if (user.status !== 'active') fail(403, 'This account is suspended')
  await setLogin(res, user)
  res.json(await getStatus(user))
})

router.post('/contact', login, async (req, res) => {
  const contact = cleanContact(req.body.contact)
  const owner = await User.findOne(contact)
  if (owner && (owner._id.equals(req.userId) || !getMissing(owner))) fail(409, 'This is already used by an account')
  res.json(await sendCode(contact.email || contact.phone))
})

router.post('/contact/verify', login, async (req, res) => {
  const contact = cleanContact(req.body.contact)
  await checkCode(contact.email || contact.phone, req.body.code)
  const owner = await User.findOne({ ...contact, _id: { $ne: req.userId } })
  if (owner && !getMissing(owner)) fail(409, 'This is already used by an account')
  if (owner) {
    await owner.deleteOne()
    req.user.googleId ||= owner.googleId
    req.user.appleId ||= owner.appleId
  }
  Object.assign(req.user, contact)
  await req.user.save()
  res.json(await getStatus(req.user))
})

router.post('/logout', async (req, res) => {
  const user = await findUser(req)
  if (user) await User.updateOne({ _id: user._id }, { $pull: { sessions: { sid: req.sid } } })
  clearLogin(res)
  res.json({ message: 'Logged out' })
})

router.post('/logout-all', login, async (req, res) => {
  await User.updateOne({ _id: req.userId }, { sessions: [] })
  clearLogin(res)
  res.json({ message: 'Logged out on every device' })
})

async function socialLogin(res, provider, email, id) {
  const field = `${provider}Id`
  let user = id && await User.findOne({ [field]: id })
  if (!user && !email) fail(400, 'We need your email to continue')
  if (!user) user = await User.findOne({ email }) || new User({ email })
  if (user.status !== 'active') fail(403, 'This account is suspended')
  if (id) user[field] = id
  await user.save()
  await setLogin(res, user)
  return getStatus(user)
}

router.post('/test/:provider', async (req, res) => {
  const { provider } = req.params
  if (!isDemo() || !['google', 'apple'].includes(provider) || social[provider].isReady()) fail(404, 'Not found')
  const { email } = cleanContact(req.body.email)
  if (!email) fail(400, 'Enter a valid email')
  res.json(await socialLogin(res, provider, email))
})

router.post('/:provider/token', async (req, res) => {
  const { provider } = req.params
  if (!['google', 'apple'].includes(provider)) fail(404, 'Not found')
  const { email, id } = await social[provider].checkToken(String(req.body.idToken))
  res.json(await socialLogin(res, provider, email, id))
})

router.get('/:provider', (req, res) => {
  const { provider } = req.params
  if (!['google', 'apple'].includes(provider)) fail(404, 'Not found')
  if (!social[provider].isReady()) return res.redirect(`${process.env.FRONTEND_URL}/${isDemo() ? `testlogin?provider=${provider}` : '?error=1'}`)
  const state = social.makeState()
  res.cookie('state', state, { httpOnly: true, secure: isSecure(), sameSite: isSecure() ? 'none' : 'lax', maxAge: 600000 })
  res.redirect(social[provider].getUrl(state))
})

async function callback(req, res) {
  const { provider } = req.params
  const { code, state } = { ...req.query, ...req.body }
  res.clearCookie('state')
  try {
    if (!social[provider]?.isReady() || !state || state !== req.cookies.state) throw new Error('Wrong state')
    const { email, id } = await social[provider].getPerson(String(code))
    await socialLogin(res, provider, email, id)
    res.redirect(303, `${process.env.FRONTEND_URL}/verify`)
  } catch (error) {
    console.error('Social login:', error.message)
    res.redirect(303, `${process.env.FRONTEND_URL}/?error=1`)
  }
}

router.get('/:provider/callback', callback)
router.post('/:provider/callback', callback)

module.exports = router
