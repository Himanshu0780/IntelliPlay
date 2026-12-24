import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { apiMock } = vi.hoisted(() => ({ apiMock: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }))
vi.mock('../../src/services/api', async (importOriginal) => ({ ...(await importOriginal()), default: apiMock }))

import { SettingsProvider } from '../../src/context/SettingsProvider'
import { useSettings } from '../../src/context/settingsContext'

const SAVED = { default_difficulty: 'hard', animation_speed: 'fast', sound_enabled: true, achievement_notifications: false }
const DEFAULTS = { default_difficulty: 'medium', animation_speed: 'normal', sound_enabled: false, achievement_notifications: true }

function Consumer() {
  const { settings, updateSettings } = useSettings()
  const [error, setError] = useState('')
  const save = (changes) => updateSettings(changes).catch(() => setError('save failed'))
  return (
    <div>
      <p data-testid="difficulty">{settings.default_difficulty}</p>
      <p data-testid="sound">{String(settings.sound_enabled)}</p>
      <button onClick={() => save({ default_difficulty: 'easy' })}>make easy</button>
      <button onClick={() => save({ sound_enabled: true })}>sound on</button>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

const renderProvider = () =>
  render(
    <SettingsProvider>
      <Consumer />
    </SettingsProvider>,
  )

beforeEach(() => {
  apiMock.get.mockReset()
  apiMock.put.mockReset()
})

describe('SettingsProvider', () => {
  it('holds the app back until the saved settings arrive, so games start on the right difficulty', async () => {
    let resolveSettings
    apiMock.get.mockReturnValue(new Promise((resolve) => (resolveSettings = resolve)))
    renderProvider()
    expect(screen.queryByTestId('difficulty')).not.toBeInTheDocument() // not even rendered yet

    await act(async () => resolveSettings({ data: SAVED }))
    expect(screen.getByTestId('difficulty')).toHaveTextContent('hard')
    expect(apiMock.get).toHaveBeenCalledWith('/settings')
  })

  it('falls back to the defaults — and still shows the app — if the settings cannot be loaded', async () => {
    apiMock.get.mockRejectedValue(new Error('network down'))
    renderProvider()
    expect(await screen.findByTestId('difficulty')).toHaveTextContent(DEFAULTS.default_difficulty)
    expect(screen.getByTestId('sound')).toHaveTextContent('false')
  })

  it('applies a change instantly, before the server has answered', async () => {
    apiMock.get.mockResolvedValue({ data: DEFAULTS })
    let finishSave
    apiMock.put.mockReturnValue(new Promise((resolve) => (finishSave = resolve)))
    const user = userEvent.setup()
    renderProvider()
    await screen.findByTestId('difficulty')

    await user.click(screen.getByRole('button', { name: 'make easy' }))
    expect(screen.getByTestId('difficulty')).toHaveTextContent('easy') // already — the PUT is still in flight
    expect(apiMock.put).toHaveBeenCalledWith('/settings', { default_difficulty: 'easy' })

    await act(async () => finishSave({ data: {} }))
    expect(screen.getByTestId('difficulty')).toHaveTextContent('easy')
  })

  it('puts back only the field that failed to save, and tells the caller', async () => {
    apiMock.get.mockResolvedValue({ data: DEFAULTS })
    const user = userEvent.setup()
    renderProvider()
    await screen.findByTestId('difficulty')

    apiMock.put.mockResolvedValueOnce({ data: {} })
    await user.click(screen.getByRole('button', { name: 'sound on' }))
    expect(screen.getByTestId('sound')).toHaveTextContent('true')

    apiMock.put.mockRejectedValueOnce(new Error('500'))
    await user.click(screen.getByRole('button', { name: 'make easy' }))

    expect(screen.getByTestId('difficulty')).toHaveTextContent('medium') // rolled back...
    expect(screen.getByTestId('sound')).toHaveTextContent('true') // ...without undoing the earlier, successful change
    expect(await screen.findByRole('alert')).toHaveTextContent('save failed')
  })
})
