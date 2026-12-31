import { useApi } from '../hooks/useApi'
import { messageFor } from '../utils/api'
import { longDate, syncedText, todayKey } from '../utils/date'
import PulseDot from './PulseDot'
import DemoNotice from './DemoNotice'
import styles from './ui.module.css'

/** Shared frame for the three detail pages: header, loading and errors. */
export default function DetailPage({ name, title, color, children }) {
  const { data, error, loading } = useApi(name)
  return (
    <div className={styles.page}>
      <header>
        <div className={styles.headingRow}>
          <PulseDot color={color} />
          <h1 className={styles.heading}>{title}</h1>
        </div>
        <p className={styles.meta}>
          {[longDate(data?.date || todayKey()), syncedText(data?.syncedAt)].filter(Boolean).join(' · ')}
        </p>
      </header>
      {data?.demo && <DemoNotice />}
      {error && <p className={styles.notice} role="alert">{messageFor(error)}</p>}
      {!error && data?.failed.length > 0 && (
        <p className={styles.notice}>Garmin didn't return everything just now, so some metrics are missing.</p>
      )}
      {data ? children(data) : loading && <div className={`${styles.card} ${styles.skeleton}`} aria-label="Loading" />}
    </div>
  )
}
