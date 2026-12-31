// Minimal client for Garmin's official Personal API.
// The API key is exchanged for a ~24h bearer token, held in memory only.
import { AppError } from './errors.js'
import { demoGarmin, isDemo } from './demo.js'

const DEFAULT_BASE_URL = 'https://personal.connectapi.garmin.com'
const TOKEN_PATH = '/personalapitoken-service/personal-api/personal-api-key/token'
const REFRESH_WINDOW_MS = 60 * 60 * 1000
const TIMEOUT_MS = 20_000

const baseUrl = () => (process.env.GARMIN_PERSONAL_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '')

let token = null // { value, expiresAt }
let pending = null // shared by parallel requests so the key is exchanged once

export function resetToken() {
  token = null
  pending = null
}

function tokenExpiry(jwt) {
  try {
    const { exp } = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString('utf8'))
    if (Number.isFinite(exp)) return exp * 1000
  } catch {
    // handled below
  }
  throw new AppError('garmin_unavailable', 502, 'token response was not a JWT with an expiry')
}

async function send(path, init) {
  try {
    return await fetch(baseUrl() + path, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch (error) {
    throw new AppError('garmin_unavailable', 502, error.name)
  }
}

async function exchangeKey() {
  const key = process.env.GARMIN_PERSONAL_API_KEY?.trim()
  if (!key) throw new AppError('garmin_not_configured', 503)

  const res = await send(TOKEN_PATH, {
    method: 'POST',
    headers: { Accept: '*/*', Authorization: `ApiKey ${key}` },
  })
  if (res.status === 401 || res.status === 403) throw new AppError('garmin_key_rejected', 502)
  if (res.status === 429) throw new AppError('garmin_rate_limited', 503)
  if (!res.ok) throw new AppError('garmin_unavailable', 502, `token HTTP ${res.status}`)

  const value = (await res.text()).trim().replace(/^"|"$/g, '')
  return { value, expiresAt: tokenExpiry(value) }
}

async function getToken() {
  if (token && token.expiresAt - Date.now() > REFRESH_WINDOW_MS) return token.value
  pending ??= exchangeKey().finally(() => { pending = null })
  token = await pending
  return token.value
}

/** GET a Personal API path. Resolves to null when Garmin has no data for it. */
export async function garminGet(path, params = {}) {
  if (isDemo()) return demoGarmin(path)
  const query = new URLSearchParams(params).toString()
  const url = query ? `${path}?${query}` : path

  for (let attempt = 0; ; attempt++) {
    const bearer = await getToken()
    const res = await send(url, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${bearer}` },
    })

    if (res.status === 401 && attempt === 0) {
      // Revoked early. Another request may already have replaced it.
      if (token?.value === bearer) token = null
      continue
    }
    if (res.status === 204 || res.status === 404) return null
    if (res.status === 401) throw new AppError('garmin_key_rejected', 502)
    if (res.status === 429) throw new AppError('garmin_rate_limited', 503)
    if (!res.ok) throw new AppError('garmin_unavailable', 502, `${path.split('/')[1]} HTTP ${res.status}`)

    const body = await res.text()
    if (!body.trim()) return null
    try {
      return JSON.parse(body)
    } catch {
      throw new AppError('garmin_unavailable', 502, 'response was not JSON')
    }
  }
}
