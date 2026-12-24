import { useState } from 'react'
import { Gamepad2 } from 'lucide-react'
import SettingsSection from './SettingsSection'
import SegmentedControl from '../ui/SegmentedControl'
import Switch from '../ui/Switch'
import { useSettings } from '../../context/settingsContext'
import { playSound } from '../../utils/sound'

const DIFFICULTY_OPTIONS = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
]

const SPEED_OPTIONS = [
  { value: 'slow', label: 'Slow' },
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
]

export default function GamePreferencesSection() {
  const { settings, updateSettings } = useSettings()
  const [error, setError] = useState('')

  async function save(changes) {
    setError('')
    try {
      await updateSettings(changes)
    } catch {
      setError("Couldn't save that change — please try again.")
    }
  }

  function handleSoundChange(enabled) {
    save({ sound_enabled: enabled })
    // Play a sample right away so turning it on is audibly confirmed.
    if (enabled) playSound('move')
  }

  return (
    <SettingsSection
      icon={Gamepad2}
      title="Game Preferences"
      description="Applied to every game, on every device you sign in on."
    >
      <div className="space-y-6">
        <SegmentedControl
          label="Default difficulty"
          description="The difficulty Tic-Tac-Toe, Chess, and Sudoku start on."
          value={settings.default_difficulty}
          onChange={(value) => save({ default_difficulty: value })}
          options={DIFFICULTY_OPTIONS}
        />
        <SegmentedControl
          label="Solver animation speed"
          description="How fast the Sudoku solver visualization plays."
          value={settings.animation_speed}
          onChange={(value) => save({ animation_speed: value })}
          options={SPEED_OPTIONS}
        />
        <Switch
          label="Sound effects"
          description="Short tones for moves, results, and achievements. Off by default."
          checked={settings.sound_enabled}
          onChange={handleSoundChange}
        />
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </SettingsSection>
  )
}
