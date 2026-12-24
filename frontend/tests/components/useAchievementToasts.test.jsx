import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { playSound } = vi.hoisted(() => ({ playSound: vi.fn() }))
vi.mock('../../src/utils/sound', () => ({ playSound }))

import { DEFAULT_SETTINGS, SettingsContext } from '../../src/context/settingsContext'
import { useAchievementToasts } from '../../src/hooks/useAchievementToasts'

const FIRST = { key: 'first_victory', title: 'First Victory', description: 'Win your first game.' }
const HARD = { key: 'perfect_victory', title: 'Perfect Victory', description: 'Win a game on Hard difficulty.' }

const renderToasts = (settings = {}) =>
  renderHook(() => useAchievementToasts(), {
    wrapper: ({ children }) => (
      <SettingsContext.Provider value={{ settings: { ...DEFAULT_SETTINGS, ...settings }, updateSettings: vi.fn() }}>
        {children}
      </SettingsContext.Provider>
    ),
  })

beforeEach(() => {
  playSound.mockClear()
})

describe('useAchievementToasts', () => {
  it('queues every achievement from one game — a single win can unlock several at once', () => {
    const { result } = renderToasts()
    act(() => result.current.announce([FIRST, HARD]))
    expect(result.current.queue.map((a) => a.key)).toEqual(['first_victory', 'perfect_victory'])
  })

  it('dismisses one toast without touching the others', () => {
    const { result } = renderToasts()
    act(() => result.current.announce([FIRST, HARD]))
    act(() => result.current.dismiss('first_victory'))
    expect(result.current.queue.map((a) => a.key)).toEqual(['perfect_victory'])
  })

  it('ignores a response with nothing newly unlocked', () => {
    const { result } = renderToasts()
    act(() => result.current.announce([]))
    act(() => result.current.announce(undefined))
    expect(result.current.queue).toEqual([])
  })

  it('shows nothing — and makes no sound — when the player has turned notifications off', () => {
    const { result } = renderToasts({ achievement_notifications: false, sound_enabled: true })
    act(() => result.current.announce([FIRST]))
    expect(result.current.queue).toEqual([])
    expect(playSound).not.toHaveBeenCalled()
  })

  it('plays the chime only if sound is on — a beat late, so it lands after the win/loss tune', () => {
    const quiet = renderToasts({ sound_enabled: false })
    act(() => quiet.result.current.announce([FIRST]))
    expect(playSound).not.toHaveBeenCalled()

    const loud = renderToasts({ sound_enabled: true })
    act(() => loud.result.current.announce([FIRST]))
    expect(playSound).toHaveBeenCalledExactlyOnceWith('achievement', 0.6)
  })
})
