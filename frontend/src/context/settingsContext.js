import { createContext, useContext } from 'react'

// Mirrors backend/app/services/settings_service.py DEFAULTS — what a user
// who has never saved a preference gets.
export const DEFAULT_SETTINGS = {
  default_difficulty: 'medium',
  animation_speed: 'normal',
  sound_enabled: false,
  achievement_notifications: true,
}

export const SettingsContext = createContext(undefined)

export function useSettings() {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used within a SettingsProvider')
  return ctx
}
