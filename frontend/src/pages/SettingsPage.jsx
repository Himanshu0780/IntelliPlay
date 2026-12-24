import { Moon, Sun } from 'lucide-react'
import PageContainer from '../components/layout/PageContainer'
import SettingsSection from '../components/settings/SettingsSection'
import GamePreferencesSection from '../components/settings/GamePreferencesSection'
import NotificationsSection from '../components/settings/NotificationsSection'
import AccountSection from '../components/settings/AccountSection'
import ResetStatisticsSection from '../components/settings/ResetStatisticsSection'
import { useTheme } from '../context/ThemeContext'

function ThemeButton({ active, onClick, icon: Icon, children }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
        active ? 'border-primary bg-primary/10 text-primary' : 'border-border text-content-muted hover:bg-surface-alt'
      }`}
    >
      <Icon className="h-4 w-4" /> {children}
    </button>
  )
}

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()

  return (
    <PageContainer className="max-w-3xl space-y-5">
      <SettingsSection
        icon={theme === 'dark' ? Moon : Sun}
        title="Appearance"
        description="Choose how IntelliPlay looks on this device."
      >
        <div className="flex gap-3">
          <ThemeButton active={theme === 'dark'} onClick={() => setTheme('dark')} icon={Moon}>
            Dark
          </ThemeButton>
          <ThemeButton active={theme === 'light'} onClick={() => setTheme('light')} icon={Sun}>
            Light
          </ThemeButton>
        </div>
      </SettingsSection>

      <GamePreferencesSection />
      <NotificationsSection />
      <AccountSection />
      <ResetStatisticsSection />
    </PageContainer>
  )
}
