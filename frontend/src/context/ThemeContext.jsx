import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const ThemeContext = createContext(undefined)

// Keep in sync with the inline script in index.html, which applies the saved theme before the
// first paint (so there is never a flash of the wrong one).
const STORAGE_KEY = 'intelliplay-theme'
const DEFAULT_THEME = 'dark'
const BROWSER_UI_COLOR = { dark: '#0B0F17', light: '#FAFAFC' } // e.g. the address bar on phones

const isTheme = (value) => value === 'dark' || value === 'light'

function readSavedTheme() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    return isTheme(saved) ? saved : null
  } catch {
    return null // storage can be blocked (private mode, strict settings)
  }
}

// Trust what's already on <html>: the inline script put it there before React existed, so the
// page and React can't disagree about which theme is showing.
function getInitialTheme() {
  const classes = document.documentElement.classList
  if (classes.contains('light')) return 'light'
  if (classes.contains('dark')) return 'dark'
  return readSavedTheme() ?? DEFAULT_THEME
}

function applyTheme(theme) {
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.classList.add(theme)
  root.style.colorScheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BROWSER_UI_COLOR[theme])
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // Only an actual choice is saved. (It used to save the default on every first load, as though
  // it had been chosen — which also meant nothing could ever tell "chose dark" from "never chose".)
  const setTheme = useCallback((next) => {
    if (!isTheme(next)) return
    const root = document.documentElement
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      root.classList.add('theme-transition') // fade every surface together, briefly
      window.setTimeout(() => root.classList.remove('theme-transition'), 300)
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* the choice still applies; it just won't survive a reload */
    }
    setThemeState(next)
  }, [])

  const toggleTheme = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme])

  // A change made in another tab applies here too.
  useEffect(() => {
    function handleStorage(event) {
      if (event.key === STORAGE_KEY && isTheme(event.newValue)) setThemeState(event.newValue)
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const value = useMemo(() => ({ theme, setTheme, toggleTheme }), [theme, setTheme, toggleTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within a ThemeProvider')
  return ctx
}
