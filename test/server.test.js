import { afterEach, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { garminGet, resetToken } from '../api/_lib/garmin.js'
import { isSignedIn, passcodeMatches, sessionCookie } from '../api/_lib/auth.js'
import * as normalize from '../api/_lib/normalize.js'
import { buildMetrics, fingerprint, summarize } from '../api/_lib/summarize.js'
import { GET as today } from '../api/today.js'
import { POST as login } from '../api/login.js'
import { activityRaw, dailyRaw, garminResponse, hrvRaw, jwt, sleepRaw } from './fixtures.js'

const DATE = new Date().toISOString().slice(0, 10)
const realFetch = globalThis.fetch
let calls

function mockGarmin(handler) {
  calls = []
  globalThis.fetch = async (url, init) => {
    const call = { path: new URL(url).pathname, method: init.method || 'GET', auth: init.headers.Authorization }
    calls.push(call)
    return handler(call, String(url))
  }
}
const tokenCalls = () => calls.filter((c) => c.method === 'POST').length
const ok = (value) => (value === null ? new Response(null, { status: 204 }) : Response.json(value))

beforeEach(() => {
  resetToken()
  Object.assign(process.env, {
    GARMIN_PERSONAL_API_KEY: 'test-key', APP_PASSCODE: 'correct horse battery', SESSION_SECRET: 's'.repeat(40),
  })
})
afterEach(() => { globalThis.fetch = realFetch })

const cookie = () => sessionCookie().split(';')[0]
const get = (query = `?date=${DATE}&fresh=1`, headers = { cookie: cookie() }) =>
  today(new Request(`http://localhost/api/today${query}`, { headers }))

test('garmin: parallel calls share one key exchange, then use the bearer token', async () => {
  const token = jwt(86_400)
  mockGarmin((c) => (c.method === 'POST' ? new Response(token) : ok({ fine: true })))
  await Promise.all([garminGet('/a'), garminGet('/b')])
  assert.equal(tokenCalls(), 1)
  assert.equal(calls[0].auth, 'ApiKey test-key')
  assert.ok(calls.slice(1).every((c) => c.auth === `Bearer ${token}`))
})

test('garmin: a token with under an hour left is replaced', async () => {
  mockGarmin((c) => (c.method === 'POST' ? new Response(jwt(1800)) : ok({})))
  await garminGet('/a')
  await garminGet('/a')
  assert.equal(tokenCalls(), 2)
})

test('garmin: a 401 is retried once with a new token, then reported', async () => {
  let rejected = false
  mockGarmin((c) => {
    if (c.method === 'POST') return new Response(jwt(86_400))
    if (!rejected) { rejected = true; return new Response('', { status: 401 }) }
    return ok({ fine: true })
  })
  assert.deepEqual(await garminGet('/a'), { fine: true })
  assert.equal(tokenCalls(), 2)

  resetToken()
  mockGarmin((c) => (c.method === 'POST' ? new Response(jwt(86_400)) : new Response('', { status: 401 })))
  await assert.rejects(garminGet('/a'), { code: 'garmin_key_rejected' })
})

test('garmin: expired key, rate limit, outage and empty replies are distinct', async () => {
  mockGarmin(() => new Response('', { status: 401 }))
  await assert.rejects(garminGet('/a'), { code: 'garmin_key_rejected' })
  for (const [status, code] of [[429, 'garmin_rate_limited'], [500, 'garmin_unavailable']]) {
    mockGarmin((c) => (c.method === 'POST' ? new Response(jwt(86_400)) : new Response('', { status })))
    await assert.rejects(garminGet('/a'), { code })
  }
  mockGarmin(() => ok(null))
  assert.equal(await garminGet('/a'), null)
})

test('auth: only a valid, unexpired, untampered cookie signs in', () => {
  const req = (c) => new Request('http://localhost', { headers: c ? { cookie: c } : {} })
  assert.equal(isSignedIn(req(`other=1; ${cookie()}`)), true)
  assert.equal(isSignedIn(req()), false)
  assert.equal(isSignedIn(req('dash_session=')), false)
  assert.equal(isSignedIn(req(`${cookie()}x`)), false)
  assert.equal(isSignedIn(req(cookie().replace(/=\d/, '=9'))), false)
  assert.equal(isSignedIn(req(cookie()), Date.now() + 31 * 86_400_000), false)
  const old = cookie()
  process.env.APP_PASSCODE = 'a different passcode'
  assert.equal(isSignedIn(req(old)), false)
})

test('auth: missing or weak configuration locks everyone out', async () => {
  assert.equal(passcodeMatches('correct horse battery'), true)
  assert.equal(passcodeMatches('wrong'), false)
  assert.equal(passcodeMatches(undefined), false)
  process.env.APP_PASSCODE = ''
  const res = await login(new Request('http://localhost/api/login', { method: 'POST', body: '{"passcode":""}' }))
  assert.equal(res.status, 503)
  assert.equal(res.headers.get('set-cookie'), null)
})

test('routes: signed-out and bad-date requests never reach Garmin', async () => {
  mockGarmin(() => ok({}))
  assert.equal((await get(undefined, {})).status, 401)
  for (const q of ['', '?date=2020-01-01', '?date=2026-02-31', '?date=../../x']) assert.equal((await get(q)).status, 400)
  assert.equal(calls.length, 0)
})

test('today: returns the three rings, and survives one failing source', async () => {
  const garmin = (fail) => mockGarmin((c, url) => {
    if (c.method === 'POST') return new Response(jwt(86_400))
    return fail && c.path.includes('/hrv/') ? new Response('', { status: 500 }) : ok(garminResponse(url, { date: DATE }))
  })
  garmin(false)
  const good = await (await get()).json()
  assert.deepEqual(good.sleep, { score: 82, label: 'GOOD', durationS: 26_400 })
  assert.deepEqual(good.recovery, { wakeBattery: 78, hrvStatus: 'BALANCED' })
  assert.deepEqual(good.strain, { battery: 61, load: { date: DATE, count: 1, value: 112, partial: false } })

  garmin(true)
  const partial = await (await get()).json()
  assert.deepEqual(partial.failed, ['hrv'])
  assert.equal(partial.recovery.hrvStatus, null)
  assert.equal(partial.recovery.wakeBattery, 78)
})

test('today: a rejected key is an error, not an empty dashboard', async () => {
  mockGarmin(() => new Response('', { status: 401 }))
  const res = await get()
  assert.equal(res.status, 502)
  assert.deepEqual(await res.json(), { error: 'garmin_key_rejected' })
})

test('normalize: missing, invalid and out-of-range values become null, never zero', () => {
  const s = (over) => normalize.sleep(sleepRaw(DATE, over), DATE)
  assert.equal(s({ sleepScores: { overall: { value: 82, qualifierKey: 'INVALID' } } }).score, null)
  assert.equal(s({ sleepScores: { overall: { value: 0 } } }).score, null)
  assert.equal(s({ sleepScores: undefined }).score, null)
  assert.equal(s({ deviceRemCapable: false }).stages.rem, null)
  assert.equal(s({ sleepNeed: { actual: 28_800 } }).needS, null)
  const manual = s({ sleepFromDevice: false })
  assert.equal(manual.score, null)
  assert.equal(manual.stages, null)
  assert.equal(manual.durationS, 26_400)
  assert.equal(normalize.sleep({ calendarDate: DATE, sleepTimeSeconds: null }, DATE), null)

  const d = normalize.daily(dailyRaw(DATE, { bodyBatteryAtWakeTime: null, averageStressLevel: -1, restingHeartRate: 0 }), DATE)
  assert.equal(d.battery.wake, null)
  assert.equal(d.stress, null)
  assert.equal(d.restingHr, null)
  assert.equal(normalize.hrv(hrvRaw(DATE, { status: 'NONE' }), DATE).status, null)
  assert.equal(normalize.hrv(hrvRaw(DATE, { lastNightAvg: null }), DATE), null)
  assert.equal(normalize.hrv(null, DATE), null)
})

test("normalize: another day's data is never shown as today's", () => {
  assert.equal(normalize.sleep(sleepRaw('2020-01-01'), DATE), null)
  assert.equal(normalize.daily(dailyRaw('2020-01-01'), DATE), null)
  assert.equal(normalize.hrv(hrvRaw('2020-01-01'), DATE), null)
  assert.deepEqual(normalize.batteryCurve([{ date: '2020-01-01' }], DATE), [])
})

test('normalize: timestamps without a zone are read as GMT', () => {
  const at = Date.parse('2026-01-02T08:00:00Z')
  for (const value of ['2026-01-02T08:00:00.0', '2026-01-02 08:00:00', '2026-01-02T08:00:00Z', at]) {
    assert.equal(normalize.daily(dailyRaw(DATE, { lastSyncTimestampGMT: value }), DATE).syncedAt, at)
  }
})

test('normalize: training load separates none, unknown and partial', () => {
  const load = (...raw) => normalize.dayLoad(normalize.activities(raw), DATE)
  const unknown = activityRaw(DATE, { activityTrainingLoad: null })
  assert.deepEqual(load(), { date: DATE, count: 0, value: 0, partial: false })
  assert.deepEqual(load(unknown), { date: DATE, count: 1, value: null, partial: false })
  assert.deepEqual(load(activityRaw(DATE), unknown), { date: DATE, count: 2, value: 112, partial: true })
})

const summaryInput = (over = {}) => ({
  date: DATE, sleep: normalize.sleep(sleepRaw(DATE), DATE), sleepTrend: [], daily: normalize.daily(dailyRaw(DATE), DATE),
  hrv: normalize.hrv(hrvRaw(DATE), DATE), hrvTrend: [], activities: normalize.activities([activityRaw(DATE)]), ...over,
})

test('summary: sends no names, places or missing metrics', () => {
  const text = JSON.stringify(buildMetrics(summaryInput({ hrv: null })))
  assert.doesNotMatch(text, /Secret|Latitude|null|false|hrv/i)
  assert.match(text, /"score_out_of_100":82/)
  assert.deepEqual(buildMetrics({ date: DATE, sleep: null, daily: null, hrv: null, activities: [] }), {})
})

test('summary: history alone is not enough to write about today', () => {
  const past = Array.from({ length: 7 }, (_, i) => ({ date: `2020-01-0${i + 1}`, lastNight: 60, score: 80, durationS: 26_000 }))
  assert.deepEqual(buildMetrics({ date: DATE, sleep: null, daily: null, hrv: null, activities: [], sleepTrend: past, hrvTrend: past }), {})
})

test('summary: reruns for new sleep or workouts, not for battery drain', () => {
  const print = (over) => fingerprint(buildMetrics(summaryInput(over)))
  const base = print()
  assert.equal(print({ daily: normalize.daily(dailyRaw(DATE, { bodyBatteryMostRecentValue: 30, averageStressLevel: 40 }), DATE) }), base)
  assert.notEqual(print({ activities: [] }), base)
  assert.notEqual(print({ sleep: normalize.sleep(sleepRaw(DATE, { sleepTimeSeconds: 20_000 }), DATE) }), base)
})

test('summary: only a complete, finished answer is accepted', async () => {
  const good = { headline: 'h', summary: 's', suggestion: 'g' }
  const reply = (stop_reason, text) => ({ beta: { messages: { create: async () => ({ stop_reason, content: [{ type: 'text', text }] }) } } })
  assert.deepEqual(await summarize({}, reply('end_turn', JSON.stringify(good))), good)
  for (const bad of [['refusal', ''], ['schema_enforcement_failed', JSON.stringify(good)], ['max_tokens', '{"head'], ['end_turn', 'oops'], ['end_turn', '{"headline":"h"}'], ['end_turn', 'null']]) {
    await assert.rejects(summarize({}, reply(...bad)), { code: 'ai_unavailable' })
  }
})
