import { useState } from 'react'
import Button from '../ui/Button'
import Input from '../ui/Input'
import api from '../../services/api'
import { setToken } from '../../utils/token'
import { passwordProblem } from '../../utils/validation'

function messageForError(err) {
  if (err.response?.status === 429) return err.response.data?.detail || 'Too many attempts. Please wait a moment and try again.'
  if (err.response?.status === 400) return err.response.data?.detail || 'Could not change your password.'
  if (err.response?.status === 422) return 'Please check the new password and try again.'
  if (err.response) return 'Something went wrong. Please try again.'
  if (err.request) return 'Unable to connect to the server.'
  return 'Something went wrong. Please try again.'
}

export default function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [succeeded, setSucceeded] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSucceeded(false)

    if (!currentPassword) return setError('Enter your current password.')
    const problem = passwordProblem(newPassword)
    if (problem) return setError(problem)
    if (newPassword !== confirmPassword) return setError('New passwords do not match.')
    if (newPassword === currentPassword) return setError('New password must be different from your current password.')

    setIsSaving(true)
    try {
      const { data } = await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      // Changing the password invalidates every older token — including the
      // one this tab was using — so adopt the fresh one to stay signed in here.
      setToken(data.access_token)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setSucceeded(true)
    } catch (err) {
      setError(messageForError(err))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3" noValidate>
      <Input
        label="Current password"
        type="password"
        autoComplete="current-password"
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
      />
      <Input
        label="New password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters."
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
      />
      <Input
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
      />

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {succeeded && (
        <p role="status" className="text-sm text-success">
          Password updated. Any other devices signed in to your account have been signed out.
        </p>
      )}

      <Button type="submit" variant="secondary" size="sm" loading={isSaving}>
        Update password
      </Button>
    </form>
  )
}
