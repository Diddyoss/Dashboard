import { useState } from 'react'
import { messageFor, signIn } from '../utils/api'
import ui from '../components/ui.module.css'
import styles from './LoginPage.module.css'

export default function LoginPage({ onSignedIn }) {
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(passcode)
      onSignedIn()
    } catch (e) {
      setError(e.code)
      setBusy(false)
    }
  }

  return (
    <main className={styles.wrap}>
      <form className={styles.form} onSubmit={submit}>
        <h1 className={ui.heading}>Dashboard</h1>
        {/* Lets password managers save the passcode. */}
        <input type="text" name="username" autoComplete="username" value="dashboard" readOnly hidden />
        <label className={styles.label} htmlFor="passcode">Passcode</label>
        <input id="passcode" className={styles.input} type="password" autoComplete="current-password" value={passcode} onChange={(e) => setPasscode(e.target.value)} required autoFocus />
        {error && <p className={ui.notice} role="alert">{messageFor(error)}</p>}
        <button className={styles.button} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  )
}
