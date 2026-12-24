import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { playSound } = vi.hoisted(() => ({ playSound: vi.fn() }))
vi.mock('../../src/utils/sound', () => ({ playSound }))

import GamePreferencesSection from '../../src/components/settings/GamePreferencesSection'
import NotificationsSection from '../../src/components/settings/NotificationsSection'
import { DEFAULT_SETTINGS, SettingsContext } from '../../src/context/settingsContext'

function renderWith(ui, { settings = {}, updateSettings = vi.fn().mockResolvedValue(undefined) } = {}) {
  render(
    <SettingsContext.Provider value={{ settings: { ...DEFAULT_SETTINGS, ...settings }, updateSettings }}>
      {ui}
    </SettingsContext.Provider>,
  )
  return { user: userEvent.setup(), updateSettings }
}

beforeEach(() => {
  playSound.mockClear()
})

describe('GamePreferencesSection', () => {
  it('shows what is currently saved', () => {
    renderWith(<GamePreferencesSection />, { settings: { default_difficulty: 'hard', animation_speed: 'slow', sound_enabled: true } })
    expect(screen.getByRole('radio', { name: 'Hard' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Slow' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Easy' })).not.toBeChecked()
    expect(screen.getByRole('switch', { name: 'Sound effects' })).toBeChecked()
  })

  it('saves only the thing you changed', async () => {
    const { user, updateSettings } = renderWith(<GamePreferencesSection />)
    await user.click(screen.getByRole('radio', { name: 'Hard' }))
    await user.click(screen.getByRole('radio', { name: 'Fast' }))
    expect(updateSettings).toHaveBeenNthCalledWith(1, { default_difficulty: 'hard' })
    expect(updateSettings).toHaveBeenNthCalledWith(2, { animation_speed: 'fast' })
  })

  it('plays a sample when you turn sound ON, so you can hear that it works — and stays quiet turning it off', async () => {
    const on = renderWith(<GamePreferencesSection />, { settings: { sound_enabled: false } })
    await on.user.click(screen.getByRole('switch', { name: 'Sound effects' }))
    expect(on.updateSettings).toHaveBeenCalledWith({ sound_enabled: true })
    expect(playSound).toHaveBeenCalledWith('move')
  })

  it('does not make a noise when sound is turned off', async () => {
    const { user, updateSettings } = renderWith(<GamePreferencesSection />, { settings: { sound_enabled: true } })
    await user.click(screen.getByRole('switch', { name: 'Sound effects' }))
    expect(updateSettings).toHaveBeenCalledWith({ sound_enabled: false })
    expect(playSound).not.toHaveBeenCalled()
  })

  it('tells you when a change could not be saved, and clears that message on the next good save', async () => {
    const updateSettings = vi.fn().mockRejectedValueOnce(new Error('500')).mockResolvedValue(undefined)
    const { user } = renderWith(<GamePreferencesSection />, { updateSettings })

    await user.click(screen.getByRole('radio', { name: 'Hard' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save that change")

    await user.click(screen.getByRole('radio', { name: 'Easy' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('NotificationsSection', () => {
  it('turns achievement pop-ups off and on', async () => {
    const { user, updateSettings } = renderWith(<NotificationsSection />)
    const toggle = screen.getByRole('switch', { name: 'Achievement notifications' })
    expect(toggle).toBeChecked()
    await user.click(toggle)
    expect(updateSettings).toHaveBeenCalledWith({ achievement_notifications: false })
  })

  it('tells you when the change could not be saved', async () => {
    const { user } = renderWith(<NotificationsSection />, { updateSettings: vi.fn().mockRejectedValue(new Error('500')) })
    await user.click(screen.getByRole('switch', { name: 'Achievement notifications' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save that change")
  })
})
