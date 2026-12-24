import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { apiMock } = vi.hoisted(() => ({ apiMock: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }))
vi.mock('../../src/services/api', async (importOriginal) => ({ ...(await importOriginal()), default: apiMock }))

import { AuthProvider } from '../../src/context/AuthContext'
import LoginPage from '../../src/pages/LoginPage'
import RegisterPage from '../../src/pages/RegisterPage'

const TOO_MANY = 'Too many attempts. Please try again in 42 seconds.'

function renderPage(page) {
  render(
    <MemoryRouter>
      <AuthProvider>{page}</AuthProvider>
    </MemoryRouter>,
  )
  return userEvent.setup()
}

async function signIn(user) {
  await user.type(screen.getByLabelText('Email'), 'alice@example.com')
  await user.type(screen.getByLabelText('Password'), 'correct-horse-battery')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
}

beforeEach(() => {
  apiMock.get.mockReset()
  apiMock.post.mockReset()
})

describe('LoginPage', () => {
  it.each([
    ['a wrong password', { response: { status: 401, data: { detail: 'Incorrect email or password.' } } }, 'Incorrect email or password.'],
    ['being locked out after too many tries', { response: { status: 429, data: { detail: TOO_MANY } } }, TOO_MANY],
    ['a server error', { response: { status: 500 } }, 'Something went wrong'],
    ['the network being down', { request: {} }, 'Unable to connect'],
  ])('tells you plainly about %s', async (_name, rejection, message) => {
    apiMock.post.mockRejectedValue(rejection)
    const user = renderPage(<LoginPage />)
    await signIn(user)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })

  it('does not call a lock-out "incorrect password" — the person may well have typed it right', async () => {
    apiMock.post.mockRejectedValue({ response: { status: 429, data: { detail: TOO_MANY } } })
    const user = renderPage(<LoginPage />)
    await signIn(user)
    expect(await screen.findByRole('alert')).not.toHaveTextContent('Incorrect')
  })
})

describe('RegisterPage', () => {
  async function fillAndSubmit(user) {
    await user.type(screen.getByLabelText('Username'), 'alice')
    await user.type(screen.getByLabelText('Email'), 'alice@example.com')
    await user.type(screen.getByLabelText('Password'), 'correct-horse-battery')
    await user.type(screen.getByLabelText('Confirm password'), 'correct-horse-battery')
    await user.click(screen.getByRole('button', { name: /create account/i }))
  }

  it.each([
    ['too many sign-ups from one address', { response: { status: 429, data: { detail: TOO_MANY } } }, TOO_MANY],
    ['a taken email or username', { response: { status: 409, data: { detail: 'Email already registered.' } } }, 'Email already registered.'],
    ['a server error', { response: { status: 500 } }, 'Something went wrong'],
  ])('tells you plainly about %s', async (_name, rejection, message) => {
    apiMock.post.mockRejectedValue(rejection)
    const user = renderPage(<RegisterPage />)
    await fillAndSubmit(user)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })
})
