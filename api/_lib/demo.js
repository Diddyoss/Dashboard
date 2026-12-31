// Sample data for trying the app before there is a Garmin key.
// Only ever active on a Vercel preview with no key: never in production, and
// it switches itself off as soon as GARMIN_PERSONAL_API_KEY is set.
import { AsyncLocalStorage } from 'node:async_hooks'
import { addDays, dateRange } from './dates.js'

export const isDemo = () => process.env.VERCEL_ENV === 'preview' && !process.env.GARMIN_PERSONAL_API_KEY?.trim()

const MINUTE = 60_000
const visitor = new AsyncLocalStorage()

/** Run a request with the visitor's date and time zone, so sample times look local. */
export const withVisitor = (request, date, run) =>
  visitor.run({ date, timeZone: request.headers.get('x-vercel-ip-timezone') || 'UTC' }, run)

function localMidnight(date, timeZone) {
  const utc = Date.parse(`${date}T00:00:00Z`)
  try {
    const shown = new Date(utc).toLocaleString('sv-SE', { timeZone }) // "YYYY-MM-DD HH:MM:SS"
    return utc - (Date.parse(`${shown.replace(' ', 'T')}Z`) - utc)
  } catch {
    return utc // unknown time zone
  }
}

// Body Battery through the day as [minute, level]: asleep, a morning run, then
// a normal day up to an 18:30 sync.
const BATTERY = [[0, 34], [418, 78], [450, 77], [495, 63], [720, 57], [900, 50], [1110, 41]]
const SYNC_MINUTE = BATTERY.at(-1)[0]

function batteryAt(minute) {
  const next = BATTERY.findIndex(([m]) => m >= minute)
  if (next <= 0) return BATTERY[0][1]
  const [[m0, v0], [m1, v1]] = [BATTERY[next - 1], BATTERY[next]]
  return Math.round(v0 + ((v1 - v0) * (minute - m0)) / (m1 - m0))
}

// Oldest first; the last entry is today.
const SCORES = [74, 81, 68, 77, 85, 79, 62, 71, 83, 88, 76, 69, 80, 82]
const HOURS = [7.1, 7.6, 6.3, 7.2, 8.1, 7.4, 5.9, 6.8, 7.7, 8.3, 7.0, 6.4, 7.5, 22 / 3]
const HRV = [58, 61, 55, 60, 66, 63, 52, 57, 62, 68, 61, 56, 63, 64]

const night = (date, i) => ({
  calendarDate: date, sleepFromDevice: true, sleepTimeSeconds: Math.round(HOURS[i] * 3600),
  sleepScores: { overall: { value: SCORES[i], qualifierKey: SCORES[i] >= 80 ? 'GOOD' : 'FAIR' } },
  sleepNeed: { actual: 500 }, sleepStartTimestampLocal: `${addDays(date, -1)}T23:12:00.0`, sleepEndTimestampLocal: `${date}T06:58:00.0`,
  deepSleepSeconds: 5400, lightSleepSeconds: 14_400, remSleepSeconds: 6600, awakeSleepSeconds: 1500,
  awakeCount: 2, avgSleepStress: 17, averageRespirationValue: 14.2, averageSpO2Value: 96,
})

const hrvNight = (date, i) => ({
  calendarDate: date, lastNightAvg: HRV[i], weeklyAvg: 61, status: 'BALANCED', baseline: { balancedLow: 54, balancedUpper: 72 },
})

// [days ago, start, type, minutes, load, aerobic, anaerobic, average heart rate]
const ACTIVITIES = [
  [0, '07:30', 'running', 45, 112, 3.2, 0.8, 148],
  [1, '18:10', 'strength_training', 50, 46, 1.4, 1.1, 112],
  [3, '06:45', 'cycling', 95, 164, 3.9, 0.6, 139],
  [4, '19:00', 'running', 32, 78, 2.7, 0.2, 141],
  [6, '08:20', 'trail_running', 88, 205, 4.3, 1.2, 152],
]

/** Stands in for a Personal API response, in the same raw shape. */
export function demoGarmin(path) {
  const { date, timeZone } = visitor.getStore()
  const midnight = localMidnight(date, timeZone)
  const days = dateRange(date, SCORES.length)

  if (path.endsWith('/dailySleep')) return night(date, SCORES.length - 1)
  if (path.endsWith('/dailySleepSummariesByDate')) return days.map(night)
  if (path.includes('/hrv/daily/')) return { hrvSummaries: days.map(hrvNight) }
  if (path.includes('/hrv-service/hrv/')) return { hrvSummary: hrvNight(date, HRV.length - 1) }
  if (path.endsWith('/usersummary/daily')) {
    return {
      calendarDate: date, lastSyncTimestampGMT: midnight + SYNC_MINUTE * MINUTE,
      bodyBatteryMostRecentValue: 41, bodyBatteryAtWakeTime: 78, bodyBatteryHighestValue: 78, bodyBatteryLowestValue: 34,
      bodyBatteryChargedValue: 44, bodyBatteryDrainedValue: 37, restingHeartRate: 49, lastSevenDaysAvgRestingHeartRate: 51,
      averageStressLevel: 28, moderateIntensityMinutes: 12, vigorousIntensityMinutes: 34,
    }
  }
  if (path.endsWith('/bodyBattery/reports/daily')) {
    return [{
      date,
      bodyBatteryValueDescriptorDTOList: [
        { bodyBatteryValueDescriptorIndex: 0, bodyBatteryValueDescriptorKey: 'timestamp' },
        { bodyBatteryValueDescriptorIndex: 1, bodyBatteryValueDescriptorKey: 'bodyBatteryLevel' },
      ],
      bodyBatteryValuesArray: Array.from({ length: SYNC_MINUTE / 30 + 1 }, (_, i) => [midnight + i * 30 * MINUTE, batteryAt(i * 30)]),
    }]
  }
  if (path.endsWith('/search/activities')) {
    return ACTIVITIES.map(([ago, start, typeKey, minutes, load, aerobic, anaerobic, averageHR], i) => ({
      activityId: i + 1, startTimeLocal: `${addDays(date, -ago)} ${start}:00`, activityType: { typeKey }, duration: minutes * 60,
      activityTrainingLoad: load, aerobicTrainingEffect: aerobic, anaerobicTrainingEffect: anaerobic, averageHR,
    }))
  }
  return null
}

/** Fixed text matching the numbers above, so previews never call or bill Claude. */
export const DEMO_SUMMARY = {
  headline: 'Well recovered, even on slightly short sleep',
  summary:
    'You slept 7 hours 20 minutes for a score of 82, about an hour under the 8 hours 20 minutes Garmin suggests. You still woke with a Body Battery of 78, and your resting heart rate of 49 is 2 below your weekly average, which usually points to good recovery. Overnight HRV of 64 ms sits inside your normal range of 54 to 72. Your 45-minute run then added a training load of 112.',
  suggestion: 'You have done the hard work for today, so keep the evening easy and aim for an earlier night.',
}
