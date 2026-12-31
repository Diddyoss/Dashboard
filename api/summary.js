import { dataRoute } from './_lib/http.js'
import { DEMO_SUMMARY, isDemo } from './_lib/demo.js'
import { cached } from './_lib/cache.js'
import { loadAll } from './_lib/data.js'
import { buildMetrics, fingerprint, summarize } from './_lib/summarize.js'

const TTL = 36 * 60 * 60

export const GET = dataRoute(async ({ date }) => {
  if (isDemo()) return { status: 'ok', ...DEMO_SUMMARY }
  const data = await loadAll(['sleep', 'sleepTrend', 'daily', 'hrv', 'hrvTrend', 'activities'], date)
  const metrics = buildMetrics({ ...data, date })
  // Without last night's data there is nothing to say about today yet.
  if (!metrics.sleep && !metrics.recovery) return { status: 'no_data' }

  const text = await cached(`summary:${date}:${fingerprint(metrics)}`, TTL, () => summarize(metrics))
  return { status: 'ok', ...text }
})
