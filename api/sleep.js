import { dataRoute } from './_lib/http.js'
import { loadAll } from './_lib/data.js'

export const GET = dataRoute(async ({ date, fresh }) => {
  const { sleep, sleepTrend, daily, failed } = await loadAll(['sleep', 'sleepTrend', 'daily'], date, { fresh })
  return { date, failed, syncedAt: daily?.syncedAt ?? null, sleep, trend: sleepTrend || [] }
})
