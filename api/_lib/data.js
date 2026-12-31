// Loads each Garmin source, normalized and cached for a few minutes.
import { garminGet } from './garmin.js'
import { cached } from './cache.js'
import { addDays } from './dates.js'
import * as normalize from './normalize.js'

const TTL = 300
export const TREND_DAYS = 14
export const LOAD_DAYS = 7
const ACTIVITY_LIMIT = 99

const DAILY = '/usersummary-service/usersummary/daily'

export const sources = {
  sleep: (date, opts) => cached(`sleep:${date}`, TTL, async () =>
    normalize.sleep(await garminGet('/sleep-service/sleep/dailySleep', { date }), date), opts),

  sleepTrend: (date, opts) => cached(`sleep-trend:${date}`, TTL, async () => {
    const raw = await garminGet('/sleep-service/sleep/dailySleepSummariesByDate', {
      startDate: addDays(date, 1 - TREND_DAYS), endDate: date,
    })
    return (raw || []).map((night) => normalize.sleep(night, night?.calendarDate)).filter((n) => n?.date)
      .map(({ date: d, score, durationS }) => ({ date: d, score, durationS }))
  }, opts),

  daily: (date, opts) => cached(`daily:${date}`, TTL, async () =>
    normalize.daily(await garminGet(DAILY, { calendarDate: date }), date), opts),

  hrv: (date, opts) => cached(`hrv:${date}`, TTL, async () =>
    normalize.hrv((await garminGet(`/hrv-service/hrv/${date}`))?.hrvSummary, date), opts),

  hrvTrend: (date, opts) => cached(`hrv-trend:${date}`, TTL, async () => {
    const raw = await garminGet(`/hrv-service/hrv/daily/${addDays(date, 1 - TREND_DAYS)}/${date}`)
    return (raw?.hrvSummaries || []).map((s) => normalize.hrv(s)).filter((h) => h?.date)
      .map(({ date: d, lastNight }) => ({ date: d, lastNight }))
  }, opts),

  batteryCurve: (date, opts) => cached(`battery-curve:${date}`, TTL, async () =>
    normalize.batteryCurve(await garminGet('/wellness-service/wellness/bodyBattery/reports/daily', {
      startDate: date, endDate: date, chunks: 48,
    }), date), opts),

  activities: (date, opts) => cached(`activities:${date}`, TTL, async () =>
    normalize.activities(await garminGet('/activitylist-service/activities/search/activities', {
      start: 0, limit: ACTIVITY_LIMIT, startDate: addDays(date, 1 - LOAD_DAYS), endDate: date,
    })), opts),
}

/**
 * Load several sources in parallel. A failed source is null and listed in
 * `failed`, so one outage doesn't blank the page. If all fail, throw.
 */
export async function loadAll(names, date, opts) {
  const results = await Promise.allSettled(names.map((name) => sources[name](date, opts)))
  const failures = results.filter((r) => r.status === 'rejected')
  if (failures.length === names.length) throw failures[0].reason
  failures.forEach((f) => console.error(f.reason?.message))
  return {
    ...Object.fromEntries(names.map((name, i) => [name, results[i].status === 'fulfilled' ? results[i].value : null])),
    failed: names.filter((_, i) => results[i].status === 'rejected'),
  }
}
