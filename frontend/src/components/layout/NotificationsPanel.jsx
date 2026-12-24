import { Bell, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAchievements } from '../../hooks/useAchievements'

const SHOWN = 5
const formatDate = (iso) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

/** What the bell shows: the achievements you unlocked most recently, from your real history.
 * It is mounted only while the popover is open, so every opening fetches fresh data. */
export default function NotificationsPanel({ onNavigate }) {
  const { data, isLoading, error } = useAchievements()

  // Newest first; two unlocked by the same game share a moment, so ties are broken by title to keep the order stable.
  const recent = (data ?? [])
    .filter((a) => a.unlocked && a.unlocked_at)
    .sort((a, b) => new Date(b.unlocked_at) - new Date(a.unlocked_at) || a.title.localeCompare(b.title))
    .slice(0, SHOWN)

  return (
    <section aria-label="Your latest achievements">
      <p className="font-display text-sm font-semibold text-content">Notifications</p>
      <p className="text-xs text-content-muted">Your latest achievements</p>

      {isLoading ? (
        <p role="status" className="py-6 text-center text-sm text-content-muted">
          Loading&hellip;
        </p>
      ) : error ? (
        <p role="alert" className="py-6 text-center text-sm text-danger">
          Couldn&rsquo;t load your achievements.
        </p>
      ) : recent.length === 0 ? (
        <div className="mt-3 flex flex-col items-center gap-2 py-5 text-center">
          <Bell className="h-6 w-6 text-content-muted" aria-hidden="true" />
          <p className="text-sm text-content-muted">Achievements you unlock by playing will appear here.</p>
        </div>
      ) : (
        <ul className="mt-3 flex flex-col gap-1">
          {recent.map((achievement) => (
            <li key={achievement.key} className="flex items-center gap-3 rounded-lg px-2 py-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-warning/15 text-warning">
                <Trophy className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-content">{achievement.title}</span>
                <span className="block text-xs text-content-muted">Unlocked {formatDate(achievement.unlocked_at)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}

      <Link to="/profile" onClick={onNavigate} className="mt-3 block rounded-lg px-2 py-1.5 text-sm font-medium text-primary hover:bg-surface-alt">
        See all achievements
      </Link>
    </section>
  )
}
