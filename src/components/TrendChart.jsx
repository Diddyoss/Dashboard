import { useState } from 'react'
import ui from './ui.module.css'
import styles from './TrendChart.module.css'

const W = 360
const H = 132
const TOP = 10
const BOTTOM = 20
const LEFT = 30
const PLOT_W = W - LEFT - 6
const PLOT_H = H - TOP - BOTTOM

/** Rounds an axis top up to a clean number. */
function niceMax(value) {
  const step = 10 ** Math.floor(Math.log10(Math.max(value, 1)))
  return [1, 2, 2.5, 5, 10].map((m) => m * step).find((m) => m >= value)
}

/** A column with a rounded top and a square base. */
function column(x, y, w, h) {
  const r = Math.min(4, h, w / 2)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

/**
 * Small single-series chart. `points` are { label, value, note } in order; a
 * null value leaves a gap. `band` shades a normal range behind a line.
 */
export default function TrendChart({ title, points, color, kind = 'bars', min = 0, max, unit = '', band, bandLabel, ticks }) {
  const [picked, setPicked] = useState(null)
  const values = points.map((p) => p.value).filter((v) => v !== null)
  if (values.length < 2) return null

  const top = max ?? niceMax(Math.max(...values, band?.high ?? 0))
  const y = (v) => TOP + PLOT_H * (1 - (v - min) / (top - min))
  const slot = PLOT_W / points.length
  const x = (i) => LEFT + slot * (i + 0.5)
  const barW = Math.min(24, slot - 2)

  const lastIndex = points.findLastIndex((p) => p.value !== null)
  const active = picked !== null && picked < points.length ? picked : lastIndex
  const shown = points[active]

  const runs = []
  points.forEach((p, i) => {
    if (p.value === null) return
    if (i > 0 && points[i - 1].value !== null) runs.at(-1).push(i)
    else runs.push([i])
  })

  const pick = (event) => {
    const box = event.currentTarget.getBoundingClientRect()
    const at = ((event.clientX - box.left) / box.width) * W
    setPicked(Math.min(points.length - 1, Math.max(0, Math.floor((at - LEFT) / slot))))
  }
  const onKey = (event) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!step) return
    event.preventDefault()
    setPicked(Math.min(points.length - 1, Math.max(0, active + step)))
  }
  const text = (p) => (p.value === null ? 'No data' : `${p.display ?? p.value}${unit}`)

  return (
    <section className={ui.card}>
      <div className={styles.head}>
        <h2 className={ui.cardTitle}>{title}</h2>
        <p className={styles.readout} aria-live="polite"><strong>{text(shown)}</strong> {shown.label}</p>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.svg}
        role="img"
        aria-label={`${title}. Use the arrow keys to read each value.`}
        tabIndex={0}
        onPointerDown={pick}
        onPointerMove={pick}
        onPointerLeave={() => setPicked(null)}
        onKeyDown={onKey}
      >
        {band && <rect x={LEFT} width={PLOT_W} y={y(band.high)} height={y(band.low) - y(band.high)} className={styles.band} />}
        {[min, (min + top) / 2, top].map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={LEFT + PLOT_W} y1={y(v)} y2={y(v)} className={styles.grid} />
            <text x={LEFT - 6} y={y(v) + 3} textAnchor="end" className={styles.axis}>{Math.round(v * 10) / 10}</text>
          </g>
        ))}
        {kind === 'line' && <line x1={x(active)} x2={x(active)} y1={TOP} y2={TOP + PLOT_H} className={styles.cross} />}

        {kind === 'bars'
          ? points.map((p, i) => p.value > min && (
            <path key={i} d={column(x(i) - barW / 2, y(p.value), barW, y(min) - y(p.value))} fill={color} opacity={picked === null || i === active ? 1 : 0.55} />
          ))
          : runs.map((run) => (
            <polyline key={run[0]} points={run.map((i) => `${x(i)},${y(points[i].value)}`).join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          ))}
        {kind === 'line' && shown.value !== null && (
          <circle cx={x(active)} cy={y(shown.value)} r="4.5" fill={color} className={styles.dot} />
        )}
        {(ticks || [0, points.length - 1]).map((i) => (
          <text key={i} x={x(i)} y={H - 5} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} dx={i === 0 ? -slot / 2 : i === points.length - 1 ? slot / 2 : 0} className={styles.axis}>
            {points[i].tick ?? points[i].label}
          </text>
        ))}
      </svg>
      {band && <p className={styles.caption}><span className={styles.swatch} />{bandLabel}</p>}
      <details className={styles.details}>
        <summary>Show as table</summary>
        <table>
          <tbody>
            {points.map((p, i) => <tr key={i}><th scope="row">{p.label}</th><td>{text(p)}{p.note ? ` (${p.note})` : ''}</td></tr>)}
          </tbody>
        </table>
      </details>
    </section>
  )
}
