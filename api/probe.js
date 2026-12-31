// TEMPORARY: reports which fields this Garmin account returns, never their
// values. Delete once the real data has been checked.
import { dataRoute } from './_lib/http.js'
import { garminGet } from './_lib/garmin.js'
import { addDays } from './_lib/dates.js'

const at = (object, path) => path.split('.').reduce((o, key) => o?.[key], object)
const state = (v) => (v === undefined ? 'absent' : v === null ? 'null' : Array.isArray(v) ? `list(${v.length})` : typeof v)
const report = (object, paths) => Object.fromEntries(paths.map((p) => [p, state(at(object, p))]))

export const GET = dataRoute(async ({ date }) => {
  const week = addDays(date, -6)
  const checks = {
    sleep: async () => report(await garminGet('/sleep-service/sleep/dailySleep', { date }), [
      'calendarDate', 'sleepFromDevice', 'retro', 'sleepTimeSeconds', 'sleepScores.overall.value', 'sleepScores.overall.qualifierKey',
      'sleepNeed.actual', 'sleepStartTimestampLocal', 'deepSleepSeconds', 'remSleepSeconds', 'deviceRemCapable', 'awakeCount',
      'avgSleepStress', 'averageRespirationValue', 'averageSpO2Value']),
    sleepTrend: async () => ({ result: state(await garminGet('/sleep-service/sleep/dailySleepSummariesByDate', { startDate: week, endDate: date })) }),
    daily: async () => report(await garminGet('/usersummary-service/usersummary/daily', { calendarDate: date }), [
      'calendarDate', 'lastSyncTimestampGMT', 'bodyBatteryAtWakeTime', 'bodyBatteryMostRecentValue', 'bodyBatteryChargedValue',
      'bodyBatteryDrainedValue', 'restingHeartRate', 'lastSevenDaysAvgRestingHeartRate', 'averageStressLevel', 'moderateIntensityMinutes']),
    hrv: async () => report(await garminGet(`/hrv-service/hrv/${date}`), [
      'hrvSummary.calendarDate', 'hrvSummary.lastNightAvg', 'hrvSummary.weeklyAvg', 'hrvSummary.status', 'hrvSummary.baseline.balancedLow']),
    hrvTrend: async () => report(await garminGet(`/hrv-service/hrv/daily/${week}/${date}`), ['hrvSummaries']),
    batteryCurve: async () => {
      const raw = await garminGet('/wellness-service/wellness/bodyBattery/reports/daily', { startDate: date, endDate: date, chunks: 48 })
      return { result: state(raw), ...report(raw?.[0], ['date', 'bodyBatteryValuesArray', 'bodyBatteryValueDescriptorDTOList']),
        columns: (raw?.[0]?.bodyBatteryValueDescriptorDTOList || []).map((c) => c.bodyBatteryValueDescriptorKey) }
    },
    activities: async () => {
      const raw = await garminGet('/activitylist-service/activities/search/activities', { start: 0, limit: 5, startDate: addDays(date, -30), endDate: date })
      return { result: state(raw), ...report(raw?.[0], ['startTimeLocal', 'activityType.typeKey', 'duration', 'activityTrainingLoad', 'aerobicTrainingEffect', 'averageHR']) }
    },
  }
  const entries = Object.entries(checks).map(async ([name, run]) => {
    try { return [name, await run()] } catch (error) { return [name, { error: error.message }] }
  })
  return Object.fromEntries(await Promise.all(entries))
})
