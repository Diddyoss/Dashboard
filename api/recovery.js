import { dataRoute } from './_lib/http.js'
import { loadAll } from './_lib/data.js'

export const GET = dataRoute(async ({ date, fresh }) => {
  const { daily, hrv, hrvTrend, sleep, failed } = await loadAll(['daily', 'hrv', 'hrvTrend', 'sleep'], date, { fresh })
  return {
    date,
    failed,
    syncedAt: daily?.syncedAt ?? null,
    wakeBattery: daily?.battery.wake ?? null,
    restingHr: daily?.restingHr ?? null,
    restingHrAvg7: daily?.restingHrAvg7 ?? null,
    sleepStress: sleep?.stress ?? null,
    hrv,
    trend: hrvTrend || [],
  }
})
