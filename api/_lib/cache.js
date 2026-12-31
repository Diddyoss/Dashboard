// Short-lived cache: Vercel Runtime Cache when deployed, in-memory locally.
// A cache failure must never break a page, so every error counts as a miss.
import { getCache } from '@vercel/functions'
import { isDemo } from './demo.js'

const PREFIX = 'garmin-dash:v1:'

export async function cached(key, ttl, load, { fresh = false } = {}) {
  if (isDemo()) return load() // sample data must never be served later as real
  let store = null
  try { store = getCache() } catch { /* no cache available */ }

  if (store && !fresh) {
    try {
      const hit = await store.get(PREFIX + key)
      if (hit) return hit.value
    } catch { /* treat as a miss */ }
  }
  const value = await load()
  if (store) {
    try { await store.set(PREFIX + key, { value }, { ttl }) } catch { /* not cached */ }
  }
  return value
}
