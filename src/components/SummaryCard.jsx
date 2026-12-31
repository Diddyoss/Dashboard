import { useEffect, useState } from 'react'
import { getData, messageFor } from '../utils/api'
import ui from './ui.module.css'
import styles from './SummaryCard.module.css'

/** `version` changes each time the rings reload, which is when to look again. */
export default function SummaryCard({ version }) {
  const [state, setState] = useState({ loading: true })

  useEffect(() => {
    const controller = new AbortController()
    getData('summary', { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setState(data) })
      .catch((error) => { if (!controller.signal.aborted) setState({ error: error.code }) })
    return () => controller.abort()
  }, [version])

  return (
    <section className={ui.card} aria-busy={Boolean(state.loading)}>
      <p className={ui.cardTitle}>Today's summary</p>
      {state.loading && <p className={styles.muted}>Reading your metrics…</p>}
      {state.status === 'no_data' && (
        <p className={styles.muted}>Your summary appears once last night's data has synced from your watch.</p>
      )}
      {state.error && (
        <p className={styles.muted}>
          Summary unavailable.{state.error.startsWith('ai_') && state.error !== 'ai_unavailable' && state.error !== 'ai_rate_limited' ? ` ${messageFor(state.error)}` : ''}
        </p>
      )}
      {state.status === 'ok' && (
        <>
          <h2 className={styles.headline}>{state.headline}</h2>
          <p className={styles.body}>{state.summary}</p>
          <p className={styles.suggestion}>{state.suggestion}</p>
          <p className={styles.footnote}>{state.demo ? 'Example text, not written by AI.' : 'Written by AI from the metrics in this app. Not medical advice.'}</p>
        </>
      )}
    </section>
  )
}
