import { dataRoute } from './_lib/http.js'
import { loadAll } from './_lib/data.js'
import { dayLoad } from './_lib/normalize.js'

export const GET = dataRoute(async ({ date, fresh }) => {
  const { sleep, daily, hrv, activities, failed } = await loadAll(['sleep', 'daily', 'hrv', 'activities'], date, { fresh })
  return {
    date,
    failed,
    syncedAt: daily?.syncedAt ?? null,
    sleep: sleep && { score: sleep.score, label: sleep.label, durationS: sleep.durationS },
    recovery: { wakeBattery: daily?.battery.wake ?? null, hrvStatus: hrv?.status ?? null },
    strain: { battery: daily?.battery.now ?? null, load: activities && dayLoad(activities, date) },
  }
})
