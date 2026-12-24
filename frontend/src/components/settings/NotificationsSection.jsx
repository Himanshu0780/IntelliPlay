import { useState } from 'react'
import { Bell } from 'lucide-react'
import SettingsSection from './SettingsSection'
import Switch from '../ui/Switch'
import { useSettings } from '../../context/settingsContext'

export default function NotificationsSection() {
  const { settings, updateSettings } = useSettings()
  const [error, setError] = useState('')

  async function handleChange(enabled) {
    setError('')
    try {
      await updateSettings({ achievement_notifications: enabled })
    } catch {
      setError("Couldn't save that change — please try again.")
    }
  }

  return (
    <SettingsSection icon={Bell} title="Notifications" description="Control which alerts you receive.">
      <div className="space-y-4">
        <Switch
          label="Achievement notifications"
          description="Show a pop-up the moment you unlock an achievement. You still earn them either way — they're always listed on your Profile."
          checked={settings.achievement_notifications}
          onChange={handleChange}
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
