import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { apiMock } = vi.hoisted(() => ({ apiMock: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }))
vi.mock('../../src/services/api', async (importOriginal) => ({ ...(await importOriginal()), default: apiMock }))

import ChangePasswordForm from '../../src/components/settings/ChangePasswordForm'
import { getToken, setToken } from '../../src/utils/token'

const OLD = 'correct-horse-battery'
const NEW = 'a-brand-new-passphrase'

async function fill(user, { current = OLD, next = NEW, confirm = next } = {}) {
  if (current) await user.type(screen.getByLabelText('Current password'), current)
  if (next) await user.type(screen.getByLabelText('New password'), next)
  if (confirm) await user.type(screen.getByLabelText('Confirm new password'), confirm)
}
const submit = (user) => user.click(screen.getByRole('button', { name: 'Update password' }))

beforeEach(() => {
  apiMock.post.mockReset()
  setToken('old-token')
})

describe('ChangePasswordForm', () => {
  describe('catches mistakes before asking the server', () => {
    it.each([
      ['no current password', { current: '' }, 'Enter your current password.'],
      ['a new password under 8 characters', { next: 'short', confirm: 'short' }, 'at least 8 characters'],
      ['a new password over 72 bytes', { next: 'é'.repeat(40), confirm: 'é'.repeat(40) }, '72 bytes'],
      ['a confirmation that does not match', { confirm: 'something-else-entirely' }, 'do not match'],
      ['the same password as before', { next: OLD, confirm: OLD }, 'must be different'],
    ])('%s', async (_name, values, message) => {
      const user = userEvent.setup()
      render(<ChangePasswordForm />)
      await fill(user, values)
      await submit(user)
      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(apiMock.post).not.toHaveBeenCalled()
    })
  })

  it('on success: sends the right request, adopts the fresh token, clears the fields, and says so', async () => {
    apiMock.post.mockResolvedValue({ data: { access_token: 'fresh-token' } })
    const user = userEvent.setup()
    render(<ChangePasswordForm />)
    await fill(user)
    await submit(user)

    expect(await screen.findByRole('status')).toHaveTextContent('Password updated')
    expect(apiMock.post).toHaveBeenCalledWith('/auth/change-password', { current_password: OLD, new_password: NEW })
    expect(getToken()).toBe('fresh-token') // the old one no longer works — this tab must carry on with the new one
    expect(screen.getByLabelText('Current password')).toHaveValue('')
    expect(screen.getByLabelText('New password')).toHaveValue('')
  })

  it("shows the server's reason for a wrong current password — and keeps the token and what was typed", async () => {
    apiMock.post.mockRejectedValue({ response: { status: 400, data: { detail: 'Current password is incorrect.' } } })
    const user = userEvent.setup()
    render(<ChangePasswordForm />)
    await fill(user)
    await submit(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('Current password is incorrect.')
    expect(getToken()).toBe('old-token') // still signed in
    expect(screen.getByLabelText('New password')).toHaveValue(NEW) // nothing to retype but the typo
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it.each([
    ['the server rejects the new password', { response: { status: 422 } }, 'check the new password'],
    ['the server fails', { response: { status: 500 } }, 'Something went wrong'],
    ['you are trying too often', { response: { status: 429, data: { detail: 'Too many attempts. Please try again in 30 seconds.' } } }, 'Too many attempts. Please try again in 30 seconds.'],
    ['the network is down', { request: {} }, 'Unable to connect to the server'],
  ])('reports it plainly when %s', async (_name, rejection, message) => {
    apiMock.post.mockRejectedValue(rejection)
    const user = userEvent.setup()
    render(<ChangePasswordForm />)
    await fill(user)
    await submit(user)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(getToken()).toBe('old-token')
  })
})
