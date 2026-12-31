import { useCallback, useEffect, useRef, useState } from 'react'
import { getData } from '../utils/api'
import { todayKey } from '../utils/date'

const STALE_MS = 5 * 60 * 1000

/** Loads /api/<name> for today, and again when the app is reopened later. */
export function useApi(name) {
  const [state, setState] = useState({ data: null, error: null, loading: true, loadedAt: 0 })
  const latest = useRef(0)

  const load = useCallback(async (fresh = false) => {
    const id = ++latest.current
    setState((s) => ({ ...s, loading: true }))
    try {
      const data = await getData(name, { fresh })
      if (id === latest.current) setState({ data, error: null, loading: false, loadedAt: Date.now() })
    } catch (error) {
      if (id !== latest.current) return
      // Keep today's numbers on a failed refresh, but never yesterday's.
      setState((s) => ({ ...s, data: s.data?.date === todayKey() ? s.data : null, error: error.code, loading: false }))
    }
  }, [name])

  useEffect(() => {
    load()
    return () => { latest.current++ }
  }, [load])

  const { data, loadedAt } = state
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - loadedAt > STALE_MS || (data && data.date !== todayKey())) load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [data, loadedAt, load])

  return { ...state, reload: load }
}
