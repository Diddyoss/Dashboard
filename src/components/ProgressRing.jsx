import { useEffect, useState } from 'react'
import styles from './ProgressRing.module.css'

const SIZE = 104
const STROKE = 10
const RADIUS = (SIZE - STROKE) / 2 - 1
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

/** A 0-100 ring. A null value draws an empty track, not a zero. */
export default function ProgressRing({ value, color, title, sublabel, large = false }) {
  // Start empty, then let the CSS transition carry the arc to each new value.
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(Math.min(Math.max(value ?? 0, 0), 100)))
    return () => cancelAnimationFrame(id)
  }, [value])

  return (
    <div className={styles.wrapper}>
      {title && <p className={styles.title}>{title}</p>}
      <div className={`${styles.ringWrap} ${large ? styles.large : ''}`}>
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
          <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} strokeWidth={STROKE} className={styles.track} />
          {value !== null && (
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              strokeWidth={STROKE}
              stroke={color}
              className={styles.arc}
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={CIRCUMFERENCE * (1 - shown / 100)}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          )}
        </svg>
        <span className={styles.value}>{value ?? '–'}</span>
      </div>
      {sublabel && <p className={styles.sub}>{sublabel}</p>}
    </div>
  )
}
