import { dataRoute } from './_lib/http.js'
import { loadAll, LOAD_DAYS } from './_lib/data.js'
import { dateRange } from './_lib/dates.js'
import { dayLoad } from './_lib/normalize.js'

export const GET = dataRoute(async ({ date, fresh }) => {
  const { daily, batteryCurve, activities, failed } = await loadAll(['daily', 'batteryCurve', 'activities'], date, { fresh })
  return {
    date,
    failed,
    syncedAt: daily?.syncedAt ?? null,
    battery: daily?.battery ?? null,
    stress: daily?.stress ?? null,
    intensity: daily?.intensity ?? null,
    curve: batteryCurve || [],
    load: activities && dayLoad(activities, date),
    week: activities ? dateRange(date, LOAD_DAYS).map((d) => dayLoad(activities, d)) : [],
    activities: (activities || []).filter((a) => a.date === date),
  }
})
