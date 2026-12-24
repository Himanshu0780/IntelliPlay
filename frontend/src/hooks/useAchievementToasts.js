import { useCallback, useState } from 'react'
import { useSettings } from '../context/settingsContext'
import { playSound } from '../utils/sound'

/** Shared by every game page: call announce(data.newly_unlocked_achievements)
 * after each move/validate response, render <AchievementToastStack queue={queue}
 * onDismiss={dismiss} /> once. Handles multiple simultaneous unlocks as a queue,
 * since a single win can cross several thresholds at once.
 *
 * Respects the user's notification settings: with notifications off, nothing
 * is shown (the achievement is still earned and recorded server-side — only
 * the pop-up is skipped). The chime plays only if sound is also on, and is
 * delayed a beat so it doesn't land on top of a win/loss tune. */
export function useAchievementToasts() {
  const { settings } = useSettings()
  const [queue, setQueue] = useState([])
  const { achievement_notifications: notificationsOn, sound_enabled: soundOn } = settings

  const announce = useCallback(
    (achievements) => {
      if (!notificationsOn || !achievements || achievements.length === 0) return
      setQueue((prev) => [...prev, ...achievements])
      if (soundOn) playSound('achievement', 0.6)
    },
    [notificationsOn, soundOn],
  )

  const dismiss = useCallback((key) => {
    setQueue((prev) => prev.filter((a) => a.key !== key))
  }, [])

  return { queue, announce, dismiss }
}
