import { useCallback, useEffect, useMemo, useState } from 'react'
import api from '../services/api'
import LoadingScreen from '../components/common/LoadingScreen'
import { DEFAULT_SETTINGS, SettingsContext } from './settingsContext'

/** Loads the signed-in user's preferences once, before any page renders —
 * so a game can start on the right difficulty on its very first frame
 * instead of generating a puzzle at the wrong one and then changing. */
export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [isLoaded, setIsLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get('/settings')
      .then(({ data }) => {
        if (!cancelled) setSettings({ ...DEFAULT_SETTINGS, ...data })
      })
      .catch(() => {
        // Preferences are a convenience: on failure fall back to the defaults
        // rather than blocking the whole app behind them.
      })
      .finally(() => {
        if (!cancelled) setIsLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Optimistic: the UI changes immediately; if the save fails, only the
  // fields that were being changed are put back, and the error is re-thrown
  // for the caller to show.
  const updateSettings = useCallback(
    async (changes) => {
      const rollback = Object.fromEntries(Object.keys(changes).map((key) => [key, settings[key]]))
      setSettings((prev) => ({ ...prev, ...changes }))
      try {
        await api.put('/settings', changes)
      } catch (err) {
        setSettings((prev) => ({ ...prev, ...rollback }))
        throw err
      }
    },
    [settings],
  )

  const value = useMemo(() => ({ settings, updateSettings }), [settings, updateSettings])

  if (!isLoaded) return <LoadingScreen />
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}
