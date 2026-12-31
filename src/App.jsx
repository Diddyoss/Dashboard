import { useEffect, useState } from 'react'
import { useHashRoute } from './hooks/useHashRoute'
import { SIGNED_OUT } from './utils/api'
import Nav from './components/Nav'
import LoginPage from './pages/LoginPage'
import HomePage from './pages/HomePage'
import SleepPage from './pages/SleepPage'
import RecoveryPage from './pages/RecoveryPage'
import StrainPage from './pages/StrainPage'
import styles from './App.module.css'

const PAGES = { sleep: SleepPage, recovery: RecoveryPage, strain: StrainPage }

export default function App() {
  const route = useHashRoute()
  const [signedOut, setSignedOut] = useState(false)

  useEffect(() => {
    const onSignedOut = () => setSignedOut(true)
    window.addEventListener(SIGNED_OUT, onSignedOut)
    return () => window.removeEventListener(SIGNED_OUT, onSignedOut)
  }, [])

  if (signedOut) return <LoginPage onSignedIn={() => setSignedOut(false)} />

  const Page = PAGES[route] || HomePage
  return (
    <div className={styles.app}>
      <main className={styles.main}><Page /></main>
      <Nav active={PAGES[route] ? route : ''} />
    </div>
  )
}
