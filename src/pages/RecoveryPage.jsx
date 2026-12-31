import { COLORS } from '../colors'
import { dateRange, longDate } from '../utils/date'
import DetailPage from '../components/DetailPage'
import MetricTile from '../components/MetricTile'
import ProgressRing from '../components/ProgressRing'
import TrendChart from '../components/TrendChart'
import ui from '../components/ui.module.css'

function restingNote(now, average) {
  if (average === null || now === null) return null
  const diff = now - average
  if (diff === 0) return `Same as your 7-day average`
  return `${Math.abs(diff)} ${diff > 0 ? 'above' : 'below'} your 7-day average of ${average}`
}

export default function RecoveryPage() {
  return (
    <DetailPage name="recovery" title="Recovery" color={COLORS.recovery}>
      {({ date, wakeBattery, restingHr, restingHrAvg7, sleepStress, hrv, trend }) => {
        const nights = new Map(trend.map((n) => [n.date, n.lastNight]))
        const points = dateRange(date, 14).map((d) => ({ label: longDate(d), value: nights.get(d) ?? null }))
        // HRV sits in a narrow personal range, so the axis hugs it instead of starting at 0.
        const inView = [...points.map((p) => p.value), hrv?.baseline?.low, hrv?.baseline?.high].filter((v) => v > 0)
        const min = Math.floor((Math.min(...inView) - 1) / 10) * 10
        const max = Math.ceil((Math.max(...inView) + 1) / 10) * 10
        return (
          <>
            {wakeBattery !== null ? (
              <div className={`${ui.card} ${ui.hero}`}>
                <ProgressRing large value={wakeBattery} color={COLORS.recovery} title="Body Battery at wake-up" sublabel="Garmin's estimate of how recharged you were" />
              </div>
            ) : <p className={ui.notice}>This morning's Body Battery hasn't synced from your watch yet.</p>}
            <div className={ui.tiles}>
              <MetricTile label="Overnight HRV" value={hrv?.lastNight} unit="ms" note={hrv?.baseline && `Your normal range is ${hrv.baseline.low}–${hrv.baseline.high}`} />
              <MetricTile label="HRV status" value={hrv?.status && hrv.status[0] + hrv.status.slice(1).toLowerCase()} note={hrv?.weekly && `7-day average ${hrv.weekly} ms`} />
              <MetricTile label="Resting heart rate" value={restingHr} unit="bpm" note={restingNote(restingHr, restingHrAvg7)} />
              <MetricTile label="Stress asleep" value={sleepStress === null ? null : Math.round(sleepStress)} note="0–100, lower is calmer" />
            </div>
            <TrendChart title="Overnight HRV, 14 nights" points={points} color={COLORS.recovery} kind="line" min={min} max={max} unit=" ms" band={hrv?.baseline} bandLabel="Your normal range" />
          </>
        )
      }}
    </DetailPage>
  )
}
