import { useCallback } from 'react'
import { useSettings } from '../context/settingsContext'
import { playSound } from '../utils/sound'

/** Returns play(name) — a no-op unless the user has turned sound on. */
export function useSound() {
  const { settings } = useSettings()
  const enabled = settings.sound_enabled
  return useCallback(
    (name, delaySeconds) => {
      if (enabled) playSound(name, delaySeconds)
    },
    [enabled],
  )
}
