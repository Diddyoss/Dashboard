// Single-user login: a passcode buys a signed, HttpOnly session cookie.
import { createHmac, timingSafeEqual } from 'node:crypto'
import { AppError } from './errors.js'

const COOKIE = 'dash_session'
const MAX_AGE_S = 60 * 60 * 24 * 30
const MIN_PASSCODE = 12
const MIN_SECRET = 32

function config() {
  const passcode = process.env.APP_PASSCODE || ''
  const secret = process.env.SESSION_SECRET || ''
  if (passcode.length < MIN_PASSCODE || secret.length < MIN_SECRET) {
    throw new AppError('login_not_configured', 503)
  }
  return { passcode, secret }
}

const hmac = (secret, text) => createHmac('sha256', secret).update(text).digest()

// The passcode is part of the signature, so changing it signs every device out.
const sign = ({ secret, passcode }, expires) => hmac(secret, `session:${expires}:${passcode}`).toString('base64url')

function safeEqual(a, b) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export function passcodeMatches(input) {
  const { passcode, secret } = config()
  // Comparing digests keeps the comparison constant-time for any input length.
  return typeof input === 'string' && timingSafeEqual(hmac(secret, input), hmac(secret, passcode))
}

export function sessionCookie(now = Date.now()) {
  const expires = Math.floor(now / 1000) + MAX_AGE_S
  return `${COOKIE}=${expires}.${sign(config(), expires)}; Path=/; Max-Age=${MAX_AGE_S}; HttpOnly; Secure; SameSite=Strict`
}

export const clearedCookie = () => `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`

export function isSignedIn(request, now = Date.now()) {
  const conf = config()
  const header = request.headers.get('cookie') || ''
  const raw = header.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)
  const [expires, signature] = (raw || '').split('.')
  if (!/^\d+$/.test(expires || '') || !signature) return false
  return Number(expires) * 1000 > now && safeEqual(signature, sign(conf, expires))
}
