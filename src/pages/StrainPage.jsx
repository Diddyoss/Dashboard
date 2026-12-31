import { COLORS } from '../colors'
import { clock, duration, longDate } from '../utils/date'
import DetailPage from '../components/DetailPage'
import MetricTile from '../components/MetricTile'
import ProgressRing from '../components/ProgressRing'
import TrendChart from '../components/TrendChart'
import ui from '../components/ui.module.css'

function activityNote(a) {
  return [
    a.start,
    a.durationS && duration(a.durationS),
    a.avgHr && `avg ${a.avgHr} bpm`,
    a.aerobic !== null && `aerobic ${a.aerobic.toFixed(1)}`,
    a.anaerobic !== null && `anaerobic ${a.anaerobic.toFixed(1)}`,
  ].filter(Boolean).join(' · ')
}

export default function StrainPage() {
  return (
    <DetailPage name="strain" title="Battery & strain" color={COLORS.strain}>
      {({ battery, stress, intensity, curve, load, week, activities }) => (
        <>
          {battery?.now ? (
            <div className={`${ui.card} ${ui.hero}`}>
              <ProgressRing large value={battery.now} color={COLORS.strain} title="Body Battery now" sublabel={battery.low && battery.high && `Between ${battery.low} and ${battery.high} today`} />
            </div>
          ) : <p className={ui.notice}>Today's Body Battery hasn't synced from your watch yet.</p>}
          <div className={ui.tiles}>
            <MetricTile label="Training load today" value={load?.value} note={load?.partial ? 'Partial: some activities have no load' : "Garmin's load, summed across activities"} />
            <MetricTile label="Average stress" value={stress} note="0–100, lower is calmer" />
            <MetricTile label="Charged" value={battery?.charged} unit="points" />
            <MetricTile label="Drained" value={battery?.drained} unit="points" />
            <MetricTile label="Moderate activity" value={intensity?.moderate} unit="min" />
            <MetricTile label="Vigorous activity" value={intensity?.vigorous} unit="min" />
          </div>
          <TrendChart title="Body Battery today" points={curve.map((p) => ({ label: clock(p.t), value: p.v }))} color={COLORS.strain} kind="line" max={100} />
          {activities.length > 0 && (
            <section className={ui.card}>
              <h2 className={ui.cardTitle}>Today's activities</h2>
              <div className={ui.rows}>
                {activities.map((a) => (
                  <div key={a.id}>
                    <div className={ui.row}><span className={ui.rowName}>{a.type}</span>{a.load !== null && <span>Load {Math.round(a.load)}</span>}</div>
                    <p className={ui.rowNote}>{activityNote(a)}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
          <TrendChart title="Training load, 7 days" points={week.map((d) => ({ label: longDate(d.date), value: d.value, note: d.partial ? 'partial' : null }))} color={COLORS.strain} />
        </>
      )}
    </DetailPage>
  )
}
