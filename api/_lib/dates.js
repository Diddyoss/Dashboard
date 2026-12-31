// Calendar-date helpers on YYYY-MM-DD keys, free of any time zone.
const DAY_MS = 86_400_000
const toMs = (key) => Date.parse(`${key}T00:00:00Z`)

export function isDateKey(key) {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false
  const ms = toMs(key)
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === key
}

export const addDays = (key, days) => new Date(toMs(key) + days * DAY_MS).toISOString().slice(0, 10)
export const daysBetween = (a, b) => Math.round((toMs(b) - toMs(a)) / DAY_MS)

/** The `count` date keys ending at `end`, oldest first. */
export const dateRange = (end, count) => Array.from({ length: count }, (_, i) => addDays(end, i - count + 1))
