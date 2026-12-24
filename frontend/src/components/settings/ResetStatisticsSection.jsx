import { useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import SettingsSection from './SettingsSection'
import Button from '../ui/Button'
import Modal from '../ui/Modal'
import api from '../../services/api'
import { useProfile } from '../../hooks/useProfile'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

function messageForError(err) {
  if (err.response) return 'Something went wrong. Nothing was deleted — please try again.'
  if (err.request) return 'Unable to connect to the server. Nothing was deleted.'
  return 'Something went wrong. Nothing was deleted — please try again.'
}

export default function ResetStatisticsSection() {
  const { data: profile, refetch } = useProfile()
  const [isOpen, setIsOpen] = useState(false)
  const [includeAchievements, setIncludeAchievements] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const cancelRef = useRef(null)

  const counts = profile
    ? ` (${plural(profile.games_played, 'game')} and ${plural(profile.sudoku_solved, 'solved Sudoku puzzle')})`
    : ''

  function openDialog() {
    setError('')
    setResult(null)
    setIncludeAchievements(false)
    setIsOpen(true)
  }

  function closeDialog() {
    if (!isResetting) setIsOpen(false)
  }

  async function handleConfirm() {
    setIsResetting(true)
    setError('')
    try {
      const { data } = await api.post('/settings/reset-statistics', { include_achievements: includeAchievements })
      setResult(data)
      setIsOpen(false)
      refetch()
    } catch (err) {
      setError(messageForError(err))
    } finally {
      setIsResetting(false)
    }
  }

  return (
    <SettingsSection icon={RotateCcw} title="Statistics" description="Reset your saved statistics.">
      <div className="space-y-3">
        <Button variant="secondary" size="sm" onClick={openDialog}>
          Reset statistics…
        </Button>

        {result && (
          <p role="status" className="text-sm text-success">
            Done — deleted {plural(result.matches_deleted, 'game')} and {plural(result.sudoku_sessions_deleted, 'Sudoku session')}
            {result.achievements_reset > 0 && `, and re-locked ${plural(result.achievements_reset, 'achievement')}`}.
          </p>
        )}
      </div>

      {isOpen && (
        <Modal
          title="Reset your statistics?"
          onClose={closeDialog}
          initialFocusRef={cancelRef}
          footer={
            <>
              <Button ref={cancelRef} variant="ghost" size="sm" onClick={closeDialog} disabled={isResetting}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleConfirm} loading={isResetting}>
                Reset statistics
              </Button>
            </>
          }
        >
          <p>
            This permanently deletes your saved game and Sudoku history{counts} and clears your Dashboard, Analytics, win
            streak, and progress toward achievements. <span className="font-medium text-content">It can&apos;t be undone.</span>
          </p>
          <label className="flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={includeAchievements}
              onChange={(e) => setIncludeAchievements(e.target.checked)}
              disabled={isResetting}
              className="mt-0.5 h-4 w-4 accent-primary"
            />
            <span>
              <span className="font-medium text-content">Also lock my achievements again</span>
              <span className="block text-xs">Achievements you&apos;ve already earned are kept unless you check this.</span>
            </span>
          </label>
          {error && (
            <p role="alert" className="text-danger">
              {error}
            </p>
          )}
        </Modal>
      )}
    </SettingsSection>
  )
}
