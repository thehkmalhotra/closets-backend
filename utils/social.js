const crypto = require('crypto')
const jwt = require('jsonwebtoken')

const { createRemoteJWKSet, jwtVerify } = require('jose')
const { fail } = require('./helpers')

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const appleKeys = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'))

const callbackUrl = provider => `${process.env.FRONTEND_URL}/api/auth/${provider}/callback`

async function getPerson(url, fields) {
  const res = await fetch(url, { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', ...fields }) })
  const data = await res.json()
  if (!data.id_token) throw new Error(data.error || 'Login failed')
  return readPerson(jwt.decode(data.id_token))
}

function readPerson(person) {
  const verified = String(person.email_verified) === 'true'
  return { id: person.sub, email: verified ? person.email?.toLowerCase() : undefined }
}

async function checkToken(token, keys, issuer, audience) {
  if (!audience) fail(503, 'This login is not connected yet')
  try {
    return readPerson((await jwtVerify(token, keys, { issuer, audience: audience.split(',') })).payload)
  } catch {
    fail(401, 'This login did not work. Please try again')
  }
}

const google = {
  checkToken: token => checkToken(token, googleKeys, ['https://accounts.google.com', 'accounts.google.com'], process.env.GOOGLE_CLIENT_ID),
  isReady: () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
  getUrl: state => 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: callbackUrl('google'), response_type: 'code', scope: 'openid email', state
  }),
  getPerson: code => getPerson('https://oauth2.googleapis.com/token', {
    code, client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: callbackUrl('google')
  })
}

const apple = {
  checkToken: token => checkToken(token, appleKeys, 'https://appleid.apple.com', process.env.APPLE_APP_CLIENT_ID || process.env.APPLE_CLIENT_ID),
  isReady: () => Boolean(process.env.APPLE_CLIENT_ID && process.env.APPLE_PRIVATE_KEY),
  getUrl: state => 'https://appleid.apple.com/auth/authorize?' + new URLSearchParams({
    client_id: process.env.APPLE_CLIENT_ID, redirect_uri: callbackUrl('apple'), response_type: 'code', response_mode: 'form_post', scope: 'email', state
  }),
  getPerson: code => {
    const secret = jwt.sign({}, process.env.APPLE_PRIVATE_KEY.replaceAll('\\n', '\n'), {
      algorithm: 'ES256', keyid: process.env.APPLE_KEY_ID, issuer: process.env.APPLE_TEAM_ID,
      audience: 'https://appleid.apple.com', subject: process.env.APPLE_CLIENT_ID, expiresIn: '5m'
    })
    return getPerson('https://appleid.apple.com/auth/token', {
      code, client_id: process.env.APPLE_CLIENT_ID, client_secret: secret, redirect_uri: callbackUrl('apple')
    })
  }
}

module.exports = { google, apple, makeState: () => crypto.randomUUID() }
