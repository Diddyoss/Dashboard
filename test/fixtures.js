// Made-up data in the shape of Garmin's Personal API. No real measurements.
import { addDays, dateRange } from '../api/_lib/dates.js'

export const jwt = (expiresInS) =>
  `x.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + expiresInS })).toString('base64url')}.sig`

export const sleepRaw = (date, over = {}) => ({
  calendarDate: date, sleepFromDevice: true, retro: false, sleepTimeSeconds: 26_400,
  sleepStartTimestampLocal: `${addDays(date, -1)}T23:12:00.0`, sleepEndTimestampLocal: `${date}T06:58:00.0`,
  deepSleepSeconds: 5400, lightSleepSeconds: 14_400, remSleepSeconds: 6600, awakeSleepSeconds: 1500, deviceRemCapable: true,
  awakeCount: 2, avgSleepStress: 17.4, averageRespirationValue: 14.2, averageSpO2Value: 96,
  sleepScores: { overall: { value: 82, qualifierKey: 'GOOD' } }, sleepNeed: { baseline: 480, actual: 500 }, ...over,
})
export const dailyRaw = (date, over = {}) => ({
  calendarDate: date, lastSyncTimestampGMT: `${date}T08:00:00.0`,
  bodyBatteryMostRecentValue: 61, bodyBatteryAtWakeTime: 78, bodyBatteryHighestValue: 78, bodyBatteryLowestValue: 24,
  bodyBatteryChargedValue: 54, bodyBatteryDrainedValue: 17, restingHeartRate: 49, lastSevenDaysAvgRestingHeartRate: 51,
  averageStressLevel: 28, moderateIntensityMinutes: 12, vigorousIntensityMinutes: 34, ...over,
})
export const hrvRaw = (date, over = {}) => ({
  calendarDate: date, lastNightAvg: 64, weeklyAvg: 61, status: 'BALANCED', baseline: { lowUpper: 48, balancedLow: 54, balancedUpper: 72 }, ...over,
})
export const activityRaw = (date, over = {}) => ({
  activityId: 1, activityName: 'Secret Street Run', startLatitude: 1.3, startTimeLocal: `${date} 07:30:00`,
  activityType: { typeKey: 'trail_running' }, duration: 2710.4, activityTrainingLoad: 112.4,
  aerobicTrainingEffect: 3.2, anaerobicTrainingEffect: 0.8, averageHR: 148, ...over,
})

/** What a fake Garmin returns for a path. `noHrv` acts like an older watch. */
export function garminResponse(url, { date, noHrv = false, unsynced = false }) {
  const { pathname } = new URL(url, 'http://x')
  const nights = dateRange(date, 14)
  if (pathname.endsWith('/dailySleep')) return unsynced ? null : sleepRaw(date)
  if (pathname.endsWith('/dailySleepSummariesByDate')) {
    return nights.filter((_, i) => i !== 4 && !(unsynced && i === 13))
      .map((d, i) => sleepRaw(d, { sleepScores: { overall: { value: d === date ? 82 : 62 + ((i * 7) % 27), qualifierKey: 'GOOD' } } }))
  }
  if (pathname.endsWith('/usersummary/daily')) return unsynced ? { calendarDate: date, bodyBatteryAtWakeTime: null } : dailyRaw(date)
  if (pathname.includes('/hrv/daily/')) return noHrv ? null : { hrvSummaries: nights.filter((_, i) => i !== 5).map((d, i) => hrvRaw(d, { lastNightAvg: d === date ? 64 : 52 + ((i * 5) % 19) })) }
  if (pathname.includes('/hrv-service/hrv/')) return noHrv || unsynced ? null : { hrvSummary: hrvRaw(date) }
  if (pathname.endsWith('/bodyBattery/reports/daily')) {
    if (unsynced) return []
    const start = Date.parse(`${date}T00:00:00Z`)
    return [{
      date,
      bodyBatteryValueDescriptorDTOList: [{ bodyBatteryValueDescriptorIndex: 0, bodyBatteryValueDescriptorKey: 'timestamp' }, { bodyBatteryValueDescriptorIndex: 1, bodyBatteryValueDescriptorKey: 'bodyBatteryLevel' }],
      bodyBatteryValuesArray: Array.from({ length: 30 }, (_, i) => [start + i * 1_800_000, i < 14 ? 24 + i * 4 : 78 - (i - 13)]),
    }]
  }
  if (pathname.endsWith('/search/activities')) {
    return [
      ...(unsynced ? [] : [activityRaw(date)]),
      activityRaw(addDays(date, -1), { activityId: 2, activityTrainingLoad: 64 }),
      activityRaw(addDays(date, -3), { activityId: 3, activityTrainingLoad: 188 }),
    ]
  }
  return undefined
}
