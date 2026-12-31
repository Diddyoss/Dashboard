/** Today as YYYY-MM-DD in the browser's own time zone. */
export function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const asDate = (key) => new Date(`${key}T12:00:00`)
const pad = (n) => String(n).padStart(2, '0')

export const longDate = (key) =>
  asDate(key).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

/** The `count` date keys ending at `end`, oldest first. */
export function dateRange(end, count) {
  return Array.from({ length: count }, (_, i) => {
    const d = asDate(end)
    d.setDate(d.getDate() - count + 1 + i)
    return todayKey(d)
  })
}

export function clock(ms) {
  const d = new Date(ms)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function duration(seconds) {
  const total = Math.round(seconds / 60)
  const h = Math.floor(total / 60)
  return h ? `${h}h ${pad(total % 60)}m` : `${total}m`
}

export function syncedText(ms) {
  if (!ms) return null
  const day = todayKey(new Date(ms))
  return day === todayKey() ? `Synced ${clock(ms)}` : `Last synced ${longDate(day)}, ${clock(ms)}`
}
