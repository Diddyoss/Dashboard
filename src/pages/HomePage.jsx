import { useApi } from '../hooks/useApi'
import { messageFor, signOut } from '../utils/api'
import { duration, longDate, syncedText, todayKey } from '../utils/date'
import { COLORS } from '../colors'
import PulseDot from '../components/PulseDot'
import DemoNotice from '../components/DemoNotice'
import ProgressRing from '../components/ProgressRing'
import SummaryCard from '../components/SummaryCard'
import ui from '../components/ui.module.css'
import styles from './HomePage.module.css'

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

function rings(data) {
  const missing = (source) => (data.failed.includes(source) ? 'Unavailable' : 'Not synced yet')
  const { sleep, recovery, strain } = data
  const load = strain.load
  return [
    {
      route: 'sleep', title: 'Sleep', value: sleep?.score ?? null,
      sublabel: sleep ? duration(sleep.durationS) : missing('sleep'),
    },
    {
      route: 'recovery', title: 'Recovery', value: recovery.wakeBattery,
      sublabel: recovery.wakeBattery === null ? missing('daily')
        : recovery.hrvStatus ? `HRV ${recovery.hrvStatus.toLowerCase()}` : 'At wake-up',
    },
    {
      route: 'strain', title: 'Battery', value: strain.battery,
      sublabel: load?.count > 0 && load.value !== null ? `Load ${load.value}${load.partial ? '+' : ''}`
        : strain.battery === null ? missing('daily') : load?.count === 0 ? 'No training yet' : 'Right now',
    },
  ]
}

export default function HomePage() {
  const { data, error, loading, loadedAt, reload } = useApi('today')

  return (
    <div className={ui.page}>
      <header className={ui.header}>
        <div>
          <div className={ui.headingRow}>
            <PulseDot color={COLORS.strain} />
            <h1 className={ui.heading}>Today</h1>
          </div>
          <p className={ui.meta}>
            {[longDate(data?.date || todayKey()), syncedText(data?.syncedAt)].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className={ui.actions}>
          <button className={ui.iconBtn} onClick={() => reload(true)} disabled={loading} aria-label="Refresh">
            <Icon d="M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0114.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0020.5 15" />
          </button>
          {!loading && !data?.demo && (
            <button className={ui.iconBtn} onClick={() => signOut().catch(() => {})} aria-label="Sign out">
              <Icon d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
            </button>
          )}
        </div>
      </header>

      {data?.demo && <DemoNotice />}
      {error && <p className={ui.notice} role="alert">{messageFor(error)}</p>}

      {data ? (
        <>
          <div className={`${ui.card} ${styles.rings}`}>
            {rings(data).map(({ route, ...ring }) => (
              <a
                key={route}
                href={`#/${route}`}
                className={styles.ringLink}
                aria-label={`${ring.title}: ${ring.value === null ? 'no score' : `${ring.value} out of 100`}. ${ring.sublabel}. Open details`}
              >
                <ProgressRing {...ring} color={COLORS[route]} />
              </a>
            ))}
          </div>
          <SummaryCard version={loadedAt} />
        </>
      ) : loading && <div className={`${ui.card} ${ui.skeleton}`} aria-label="Loading" />}
    </div>
  )
}
