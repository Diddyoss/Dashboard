import { afterEach, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { GET as today } from '../api/today.js'
import { GET as sleep } from '../api/sleep.js'
import { GET as recovery } from '../api/recovery.js'
import { GET as strain } from '../api/strain.js'
import { GET as summary } from '../api/summary.js'

const DATE = new Date().toISOString().slice(0, 10)
const realFetch = globalThis.fetch
const get = async (route, headers = {}) => {
  const res = await route(new Request(`http://localhost/api/x?date=${DATE}`, { headers }))
  return { status: res.status, body: await res.json() }
}

beforeEach(() => {
  for (const key of ['GARMIN_PERSONAL_API_KEY', 'ANTHROPIC_API_KEY', 'APP_PASSCODE', 'SESSION_SECRET']) delete process.env[key]
  process.env.VERCEL_ENV = 'preview'
  globalThis.fetch = async () => { throw new Error('sample data must not use the network') }
})
afterEach(() => {
  delete process.env.VERCEL_ENV
  globalThis.fetch = realFetch
})

test('demo: every page has labelled data without keys, login or network', async () => {
  for (const route of [today, sleep, recovery, strain, summary]) {
    const { status, body } = await get(route)
    assert.equal(status, 200)
    assert.equal(body.demo, true)
    assert.deepEqual(body.failed ?? [], [])
  }
  const s = (await get(strain)).body
  assert.equal(s.curve.at(-1).v, s.battery.now)
  assert.equal(Math.max(...s.curve.map((p) => p.v)) <= s.battery.high, true)
  assert.equal(s.week.filter((d) => d.value > 0).length, 5)
})

test('demo: the summary quotes the numbers on the pages', async () => {
  const [{ body: s }, { body: r }, { body: t }] = await Promise.all([get(sleep), get(recovery), get(today)])
  const { summary: text } = (await get(summary)).body
  for (const n of [s.sleep.score, r.wakeBattery, r.restingHr, r.hrv.lastNight, r.hrv.baseline.low, r.hrv.baseline.high, t.strain.load.value]) {
    assert.match(text, new RegExp(`\\b${n}\\b`))
  }
  assert.equal(r.restingHrAvg7 - r.restingHr, 2)
  assert.equal(s.sleep.durationS, 26_400)
})

test("demo: the day starts at midnight in the visitor's time zone", async () => {
  const { body } = await get(strain, { 'x-vercel-ip-timezone': 'Asia/Singapore' })
  assert.equal(body.curve[0].t, Date.parse(`${DATE}T00:00:00+08:00`))
})

test('demo: never in production, locally by default, or once a key exists', async () => {
  for (const env of [{ VERCEL_ENV: 'production' }, { VERCEL_ENV: '' }, { VERCEL_ENV: 'preview', GARMIN_PERSONAL_API_KEY: 'k' }]) {
    Object.assign(process.env, env)
    for (const route of [today, summary]) assert.deepEqual(await get(route), { status: 503, body: { error: 'login_not_configured' } })
  }
  Object.assign(process.env, { APP_PASSCODE: 'correct horse battery', SESSION_SECRET: 's'.repeat(40) })
  assert.equal((await get(today)).status, 401)
})
