// Turns the day's normalized metrics into a short written summary with Claude.
import { createHash } from 'node:crypto'
import Anthropic from '@anthropic-ai/sdk'
import { AppError } from './errors.js'
import { average, dayLoad } from './normalize.js'

export const MODEL = 'claude-opus-5-6'

const SYSTEM = `You write the daily summary in a personal fitness dashboard. The reader is the person wearing the Garmin watch.

You receive today's metrics as JSON. Explain what they mean together for today: how well the reader slept, how recovered they look, and what that suggests about how hard to push. Compare with the recent averages where they are given.

Rules:
- Use only numbers that appear in the JSON. Never estimate, derive or invent a metric.
- If a metric isn't in the JSON, don't mention it or say that it is missing.
- Wake Body Battery is Garmin's 0-100 energy estimate at wake time. Training load is Garmin's per-activity load added up for the day; it has no upper limit and is not a score out of 100.
- When signals disagree, say so. When the data only supports a weak conclusion, say that too.
- This is wellness information. Don't diagnose, name medical conditions or give medical advice.
- Plain, direct sentences addressed to "you". No greetings, emoji, markdown or hype.

headline: at most 8 words, the main takeaway.
summary: 3 to 4 sentences.
suggestion: one practical sentence for today.`

const SCHEMA = {
  type: 'object',
  properties: {
    headline: { type: 'string' },
    summary: { type: 'string' },
    suggestion: { type: 'string' },
  },
  required: ['headline', 'summary', 'suggestion'],
  additionalProperties: false,
}

/** Drop nulls and empty objects so the model never sees a missing metric. */
function compact(value) {
  if (Array.isArray(value)) return value.map(compact)
  if (value === null || typeof value !== 'object') return value
  const entries = Object.entries(value)
    .map(([k, v]) => [k, compact(v)])
    .filter(([, v]) => v !== null && v !== undefined && v !== false && !(typeof v === 'object' && Object.keys(v).length === 0))
  return Object.fromEntries(entries)
}

const minutes = (s) => (s === null || s === undefined ? null : Math.round(s / 60))

/**
 * What Claude sees. Current Body Battery is deliberately absent: it changes all
 * day, so quoting it would make the cached text contradict the ring.
 */
export function buildMetrics({ date, sleep, sleepTrend, daily, hrv, hrvTrend, activities }) {
  const earlierNights = (sleepTrend || []).filter((n) => n.date !== date).slice(-7)
  const earlierHrv = (hrvTrend || []).filter((n) => n.date !== date).slice(-7)
  const load = activities && dayLoad(activities, date)

  return compact({
    sleep: sleep && {
      score_out_of_100: sleep.score,
      rating: sleep.label,
      duration_minutes: minutes(sleep.durationS),
      garmin_sleep_need_minutes: minutes(sleep.needS),
      deep_minutes: minutes(sleep.stages?.deep),
      rem_minutes: minutes(sleep.stages?.rem),
      awake_minutes: minutes(sleep.stages?.awake),
      average_stress_while_asleep_0_to_100: sleep.stress,
      average_score_previous_nights: average(earlierNights.map((n) => n.score)),
      average_duration_minutes_previous_nights: minutes(average(earlierNights.map((n) => n.durationS))),
    },
    recovery: {
      wake_body_battery_0_to_100: daily?.battery.wake,
      resting_heart_rate_bpm: daily?.restingHr,
      resting_heart_rate_7_day_average_bpm: daily?.restingHrAvg7,
      overnight_hrv_ms: hrv?.lastNight,
      hrv_status_from_garmin: hrv?.status,
      hrv_personal_baseline_ms: hrv?.baseline,
      // History only means something next to last night's reading.
      average_hrv_previous_nights_ms: hrv && average(earlierHrv.map((n) => n.lastNight)),
    },
    training_today: load && load.count > 0 && {
      total_load: load.value,
      total_load_excludes_some_activities: load.partial || null,
      activities: activities.filter((a) => a.date === date).map((a) => ({
        type: a.type,
        duration_minutes: minutes(a.durationS),
        load: a.load,
        average_heart_rate_bpm: a.avgHr,
      })),
    },
  })
}

/** Changes only when something worth re-explaining changes, not on every sync. */
export const fingerprint = (metrics) =>
  createHash('sha256').update(`${MODEL}\n${SYSTEM}\n${JSON.stringify(metrics)}`).digest('hex').slice(0, 32)

export async function summarize(metrics, client) {
  if (!client) {
    if (!process.env.ANTHROPIC_API_KEY) throw new AppError('ai_not_configured', 503)
    client = new Anthropic({ timeout: 60_000, maxRetries: 1 })
  }

  let response
  try {
    response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16_000,
      system: SYSTEM,
      messages: [{ role: 'user', content: JSON.stringify(metrics) }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      // If a safety filter wrongly declines, retry on Anthropic's recommended model.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    })
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) throw new AppError('ai_key_rejected', 502)
    if (error instanceof Anthropic.RateLimitError) throw new AppError('ai_rate_limited', 503)
    if (error instanceof Anthropic.APIError) throw new AppError('ai_unavailable', 502, `HTTP ${error.status}: ${error.message}`)
    throw error
  }

  // refusal, max_tokens, schema_enforcement_failed: the text can't be trusted.
  if (response.stop_reason !== 'end_turn') throw new AppError('ai_unavailable', 502, response.stop_reason)
  const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('')
  let result
  try { result = JSON.parse(text) } catch { throw new AppError('ai_unavailable', 502, 'invalid JSON') }
  const { headline, summary, suggestion } = result ?? {}
  if (![headline, summary, suggestion].every((s) => typeof s === 'string' && s.trim())) {
    throw new AppError('ai_unavailable', 502, 'incomplete summary')
  }
  return { headline, summary, suggestion }
}
