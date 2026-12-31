import { COLORS } from '../colors'
import { dateRange, duration, longDate } from '../utils/date'
import DetailPage from '../components/DetailPage'
import MetricTile from '../components/MetricTile'
import ProgressRing from '../components/ProgressRing'
import TrendChart from '../components/TrendChart'
import ui from '../components/ui.module.css'

const STAGES = [['deep', 'Deep'], ['light', 'Light'], ['rem', 'REM'], ['awake', 'Awake']]

function Stages({ stages }) {
  const rows = STAGES.filter(([key]) => stages?.[key] !== null && stages?.[key] !== undefined)
  const total = rows.reduce((sum, [key]) => sum + stages[key], 0)
  if (!total) return null
  return (
    <section className={ui.card}>
      <h2 className={ui.cardTitle}>Sleep stages</h2>
      <div className={ui.rows}>
        {rows.map(([key, name]) => (
          <div key={key}>
            <div className={ui.row}><span>{name}</span><span>{duration(stages[key])}</span></div>
            <div className={ui.bar}><div className={ui.barFill} style={{ width: `${(stages[key] / total) * 100}%`, background: COLORS.sleep }} /></div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function SleepPage() {
  return (
    <DetailPage name="sleep" title="Sleep" color={COLORS.sleep}>
      {({ date, sleep, trend }) => {
        const scores = new Map(trend.map((n) => [n.date, n]))
        const points = dateRange(date, 14).map((d) => ({
          label: longDate(d),
          value: scores.get(d)?.score ?? null,
          note: scores.has(d) ? duration(scores.get(d).durationS) : null,
        }))
        return (
          <>
            {sleep ? (
              <>
                {sleep.score !== null && (
                  <div className={`${ui.card} ${ui.hero}`}>
                    <ProgressRing large value={sleep.score} color={COLORS.sleep} title="Sleep score" sublabel={sleep.label && `Garmin rates this ${sleep.label.toLowerCase()}`} />
                  </div>
                )}
                <div className={ui.tiles}>
                  <MetricTile label="Time asleep" value={duration(sleep.durationS)} note={sleep.needS && `Need ${duration(sleep.needS)}`} />
                  <MetricTile label="Bed to wake" value={sleep.start && sleep.end ? `${sleep.start}–${sleep.end}` : null} />
                  <MetricTile label="Times awake" value={sleep.awakenings} />
                  <MetricTile label="Stress asleep" value={sleep.stress === null ? null : Math.round(sleep.stress)} note="0–100, lower is calmer" />
                  <MetricTile label="Breathing rate" value={sleep.respiration === null ? null : Math.round(sleep.respiration * 10) / 10} unit="br/min" />
                  <MetricTile label="Blood oxygen" value={sleep.spo2 === null ? null : Math.round(sleep.spo2)} unit="%" note="Wrist estimate, average" />
                </div>
                <Stages stages={sleep.stages} />
              </>
            ) : <p className={ui.notice}>Last night's sleep hasn't synced from your watch yet.</p>}
            <TrendChart title="Sleep score, 14 nights" points={points} color={COLORS.sleep} max={100} />
          </>
        )
      }}
    </DetailPage>
  )
}
