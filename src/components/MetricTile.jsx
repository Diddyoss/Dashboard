import styles from './ui.module.css'

/** Renders nothing when there is no trustworthy value. */
export default function MetricTile({ label, value, unit, note }) {
  if (value === null || value === undefined) return null
  return (
    <div className={styles.card}>
      <p className={styles.tileLabel}>{label}</p>
      <p className={styles.tileValue}>{value}{unit && <span className={styles.tileUnit}>{unit}</span>}</p>
      {note && <p className={styles.tileNote}>{note}</p>}
    </div>
  )
}
