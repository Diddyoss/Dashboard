// Raw Garmin JSON -> clean metrics. This file is the only place that decides
// whether a number is trustworthy. Anything missing, out of range, flagged
// invalid or belonging to another day becomes null, and the UI leaves it out.

/** The value if it is a real number within [min, max], otherwise null. */
export function num(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : null
}

const oneOf = (value, allowed) => (allowed.includes(value) ? value : null)
const score = (v) => num(v, 1, 100)
const seconds = (v) => num(v, 0, 86_400)
const heartRate = (v) => num(v, 25, 220)

/** "HH:MM" from a Garmin local timestamp (ISO text, or ms already shifted to local). */
function localClock(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return new Date(value).toISOString().slice(11, 16)
  return typeof value === 'string' ? /[T ](\d{2}:\d{2})/.exec(value)?.[1] ?? null : null
}

/** Epoch ms from a Garmin GMT timestamp, which usually has no "Z". */
function gmtMs(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value !== 'string') return null
  const iso = value.replace(' ', 'T')
  const ms = Date.parse(/(Z|[+-]\d{2}:?\d{2})$/.test(iso) ? iso : `${iso}Z`)
  return Number.isFinite(ms) ? ms : null
}

export function sleep(raw, date) {
  if (!raw || raw.calendarDate !== date) return null
  const durationS = num(raw.sleepTimeSeconds, 1, 86_400)
  if (durationS === null) return null

  // Hand-entered nights have times but no measurements behind them.
  const measured = raw.sleepFromDevice !== false && raw.retro !== true
  const overall = raw.sleepScores?.overall
  const label = oneOf(overall?.qualifierKey, ['EXCELLENT', 'GOOD', 'FAIR', 'POOR'])
  const value = measured && overall?.qualifierKey !== 'INVALID' ? score(overall?.value) : null
  // Garmin reports sleep need in minutes; reject anything that isn't a plausible night.
  const needMin = num(raw.sleepNeed?.actual, 240, 840)

  return {
    date,
    score: value,
    label: value === null ? null : label,
    durationS,
    needS: needMin === null ? null : needMin * 60,
    start: localClock(raw.sleepStartTimestampLocal),
    end: localClock(raw.sleepEndTimestampLocal),
    stages: measured
      ? {
          deep: seconds(raw.deepSleepSeconds),
          light: seconds(raw.lightSleepSeconds),
          rem: raw.deviceRemCapable === false ? null : seconds(raw.remSleepSeconds),
          awake: seconds(raw.awakeSleepSeconds),
        }
      : null,
    awakenings: measured ? num(raw.awakeCount, 0, 100) : null,
    stress: measured ? num(raw.avgSleepStress, 0, 100) : null,
    respiration: measured ? num(raw.averageRespirationValue, 4, 40) : null,
    spo2: measured ? num(raw.averageSpO2Value, 70, 100) : null,
  }
}

export function daily(raw, date) {
  if (!raw || raw.calendarDate !== date) return null
  return {
    date,
    syncedAt: gmtMs(raw.lastSyncTimestampGMT),
    battery: {
      now: score(raw.bodyBatteryMostRecentValue),
      wake: score(raw.bodyBatteryAtWakeTime),
      high: score(raw.bodyBatteryHighestValue),
      low: score(raw.bodyBatteryLowestValue),
      charged: num(raw.bodyBatteryChargedValue, 0, 200),
      drained: num(raw.bodyBatteryDrainedValue, 0, 200),
    },
    restingHr: heartRate(raw.restingHeartRate),
    restingHrAvg7: heartRate(raw.lastSevenDaysAvgRestingHeartRate),
    // Garmin sends negative stress values when it has too little data.
    stress: num(raw.averageStressLevel, 0, 100),
    intensity: { moderate: num(raw.moderateIntensityMinutes, 0, 1440), vigorous: num(raw.vigorousIntensityMinutes, 0, 1440) },
  }
}

export function hrv(summary, date) {
  if (!summary || (date && summary.calendarDate !== date)) return null
  const lastNight = num(summary.lastNightAvg, 5, 300)
  if (lastNight === null) return null
  const low = num(summary.baseline?.balancedLow, 5, 300)
  const high = num(summary.baseline?.balancedUpper, 5, 300)
  return {
    date: summary.calendarDate,
    lastNight,
    weekly: num(summary.weeklyAvg, 5, 300),
    status: oneOf(summary.status, ['BALANCED', 'UNBALANCED', 'LOW', 'POOR']),
    baseline: low !== null && high !== null && low < high ? { low, high } : null,
  }
}

export function batteryCurve(raw, date) {
  const report = Array.isArray(raw) ? raw.find((r) => r?.date === date) : null
  const columns = report?.bodyBatteryValueDescriptorDTOList || []
  const column = (pattern) =>
    columns.find((c) => pattern.test(c?.bodyBatteryValueDescriptorKey || ''))?.bodyBatteryValueDescriptorIndex
  const time = column(/^timestamp$/i)
  const level = column(/^bodyBatteryLevel$/i)
  if (time === undefined || level === undefined) return []
  return (report.bodyBatteryValuesArray || [])
    .map((row) => ({ t: gmtMs(row?.[time]), v: score(row?.[level]) }))
    .filter((p) => p.t !== null && p.v !== null)
    .sort((a, b) => a.t - b.t)
}

export function activities(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((a) => typeof a?.startTimeLocal === 'string')
    .map((a) => ({
      id: String(a.activityId),
      date: a.startTimeLocal.slice(0, 10),
      start: localClock(a.startTimeLocal),
      type: typeof a.activityType?.typeKey === 'string' ? a.activityType.typeKey.replace(/_/g, ' ') : 'activity',
      durationS: num(a.duration, 1, 7 * 86_400),
      load: num(a.activityTrainingLoad, 0, 3000),
      aerobic: num(a.aerobicTrainingEffect, 0, 5),
      anaerobic: num(a.anaerobicTrainingEffect, 0, 5),
      avgHr: heartRate(a.averageHR),
    }))
}

/** Garmin's own per-activity load, added up for one day. */
export function dayLoad(list, date) {
  const day = list.filter((a) => a.date === date)
  const known = day.filter((a) => a.load !== null)
  return {
    date,
    count: day.length,
    value: day.length > 0 && known.length === 0 ? null : Math.round(known.reduce((sum, a) => sum + a.load, 0)),
    partial: known.length > 0 && known.length < day.length,
  }
}

/** Mean of the usable values, or null when there are too few to call it an average. */
export function average(values, minimum = 4) {
  const usable = values.filter((v) => v !== null && v !== undefined)
  return usable.length < minimum ? null : Math.round(usable.reduce((a, b) => a + b, 0) / usable.length)
}
