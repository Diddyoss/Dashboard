import { todayKey } from './date'

export const SIGNED_OUT = 'dashboard:signed-out'

const MESSAGES = {
  bad_date: "This device's date looks wrong. Check its clock and time zone.",
  garmin_not_configured: 'The Garmin API key has not been added in Vercel yet.',
  garmin_key_rejected: 'Garmin rejected the API key. It may have expired; create a new one in Garmin Connect.',
  garmin_rate_limited: 'Garmin is limiting requests right now. Try again in a few minutes.',
  garmin_unavailable: "Garmin couldn't be reached. Try again shortly.",
  login_not_configured: 'APP_PASSCODE (12+ characters) and SESSION_SECRET (32+ characters) must be set in Vercel.',
  wrong_passcode: 'That passcode is not right.',
  ai_not_configured: 'The Claude API key has not been added in Vercel yet.',
  ai_key_rejected: 'The Claude API key was rejected.',
}

export const messageFor = (code) => MESSAGES[code] || 'Something went wrong. Try again shortly.'

async function request(path, init) {
  let res
  try {
    res = await fetch(path, { credentials: 'same-origin', ...init })
  } catch {
    throw Object.assign(new Error('offline'), { code: 'offline' })
  }
  const body = await res.json().catch(() => null)
  if (res.ok && body) return body
  const code = body?.error || 'server_error'
  if (code === 'signed_out') window.dispatchEvent(new Event(SIGNED_OUT))
  throw Object.assign(new Error(code), { code })
}

export const getData = (name, { fresh = false, signal } = {}) =>
  request(`/api/${name}?date=${todayKey()}${fresh ? '&fresh=1' : ''}`, { signal })

export const signIn = (passcode) =>
  request('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  })

export async function signOut() {
  await request('/api/login', { method: 'DELETE' })
  window.dispatchEvent(new Event(SIGNED_OUT))
}
