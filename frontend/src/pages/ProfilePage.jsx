import { useState } from 'react'
import { User, History, Grid3x3, Trophy } from 'lucide-react'
import PageContainer from '../components/layout/PageContainer'
import Avatar from '../components/ui/Avatar'
import { useAuth } from '../context/AuthContext'
import { useProfile } from '../hooks/useProfile'
import ProfileOverviewTab from '../components/profile/ProfileOverviewTab'
import MatchHistoryTab from '../components/profile/MatchHistoryTab'
import SudokuHistoryTab from '../components/profile/SudokuHistoryTab'
import AchievementsTab from '../components/profile/AchievementsTab'

const TABS = [
  { key: 'overview', label: 'Profile', icon: User },
  { key: 'matches', label: 'Match History', icon: History },
  { key: 'sudoku', label: 'Sudoku History', icon: Grid3x3 },
  { key: 'achievements', label: 'Achievements', icon: Trophy },
]

function formatMemberSince(isoString) {
  if (!isoString) return '—'
  return new Date(isoString).toLocaleDateString(undefined, { year: 'numeric', month: 'long' })
}

export default function ProfilePage() {
  const { user } = useAuth()
  const { data: profile, isLoading } = useProfile()
  const [activeTab, setActiveTab] = useState('overview')

  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-col items-center gap-4 rounded-3xl border border-border bg-surface/60 p-8 text-center sm:flex-row sm:text-left">
        <Avatar name={user?.username} size="lg" />
        <div>
          <h1 className="font-display text-xl font-semibold text-content">{user?.username}</h1>
          <p className="text-sm text-content-muted">{user?.email}</p>
          <p className="mt-1 text-xs text-content-muted">Member since {formatMemberSince(user?.created_at)}</p>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface-alt/40 p-1">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.key ? 'bg-primary text-on-primary' : 'text-content-muted hover:text-content'
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && <ProfileOverviewTab profile={profile} isLoading={isLoading} />}
      {activeTab === 'matches' && <MatchHistoryTab />}
      {activeTab === 'sudoku' && <SudokuHistoryTab />}
      {activeTab === 'achievements' && <AchievementsTab />}
    </PageContainer>
  )
}
