import styles from './Nav.module.css'

const Icon = ({ children }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

const TABS = [
  { route: '', label: 'Home', icon: <><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></> },
  { route: 'sleep', label: 'Sleep', icon: <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" /> },
  { route: 'recovery', label: 'Recovery', icon: <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" /> },
  { route: 'strain', label: 'Strain', icon: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /> },
]

export default function Nav({ active }) {
  return (
    <nav className={styles.nav} aria-label="Main">
      {TABS.map(({ route, label, icon }) => (
        <a
          key={label}
          href={`#/${route}`}
          className={`${styles.tab} ${active === route ? styles.active : ''}`}
          aria-current={active === route ? 'page' : undefined}
        >
          <span className={styles.icon}><Icon>{icon}</Icon></span>
          <span className={styles.label}>{label}</span>
        </a>
      ))}
    </nav>
  )
}
