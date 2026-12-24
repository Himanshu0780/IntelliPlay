import { act, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { apiMock } = vi.hoisted(() => ({ apiMock: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }))
vi.mock('../../src/services/api', async (importOriginal) => ({ ...(await importOriginal()), default: apiMock }))

import RequireGuest from '../../src/components/common/RequireGuest'
import { AuthProvider, useAuth } from '../../src/context/AuthContext'
import { UNAUTHORIZED_EVENT } from '../../src/services/api'
import { getToken, setToken } from '../../src/utils/token'

const USER = { id: 1, username: 'alice', email: 'alice@example.com' }

function Status() {
  const { isAuthenticated, isLoading } = useAuth()
  return <p>{isLoading ? 'checking' : isAuthenticated ? 'signed in' : 'signed out'}</p>
}
const renderStatus = () =>
  render(
    <AuthProvider>
      <Status />
    </AuthProvider>,
  )

beforeEach(() => {
  apiMock.get.mockReset()
  apiMock.post.mockReset()
})

describe('AuthProvider', () => {
  it('starts signed out, without asking the server, when there is no stored token', async () => {
    renderStatus()
    expect(await screen.findByText('signed out')).toBeInTheDocument()
    expect(apiMock.get).not.toHaveBeenCalled()
  })

  it('restores the session from a stored token', async () => {
    setToken('stored')
    apiMock.get.mockResolvedValue({ data: USER })
    renderStatus()
    expect(await screen.findByText('signed in')).toBeInTheDocument()
    expect(apiMock.get).toHaveBeenCalledWith('/auth/me')
  })

  it('treats a stored token the server rejects as signed out, and throws the dead token away', async () => {
    setToken('expired')
    apiMock.get.mockRejectedValue({ response: { status: 401 } })
    renderStatus()
    expect(await screen.findByText('signed out')).toBeInTheDocument()
    expect(getToken()).toBeNull()
  })

  it('signs you out the moment any request reports the session is gone (expired, or revoked by a password change elsewhere)', async () => {
    setToken('stored')
    apiMock.get.mockResolvedValue({ data: USER })
    renderStatus()
    expect(await screen.findByText('signed in')).toBeInTheDocument()

    act(() => {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    })

    expect(screen.getByText('signed out')).toBeInTheDocument()
    expect(getToken()).toBeNull()
  })
})

describe('RequireGuest (the sign-in page guard)', () => {
  function renderAt(entry, { signedIn }) {
    if (signedIn) {
      setToken('stored')
      apiMock.get.mockResolvedValue({ data: USER })
    }
    render(
      <MemoryRouter initialEntries={[entry]}>
        <AuthProvider>
          <Routes>
            <Route element={<RequireGuest />}>
              <Route path="/login" element={<p>the login page</p>} />
            </Route>
            <Route path="/settings" element={<p>the settings page</p>} />
            <Route path="/dashboard" element={<p>the dashboard page</p>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    )
  }

  it('shows the login page to someone who is signed out', async () => {
    renderAt('/login', { signedIn: false })
    expect(await screen.findByText('the login page')).toBeInTheDocument()
  })

  it('sends a signed-in person back to the page that made them sign in', async () => {
    // Regression: this used to ignore where they were headed and always went to the dashboard.
    renderAt({ pathname: '/login', state: { from: { pathname: '/settings' } } }, { signedIn: true })
    expect(await screen.findByText('the settings page')).toBeInTheDocument()
  })

  it('otherwise sends them to the dashboard', async () => {
    renderAt('/login', { signedIn: true })
    expect(await screen.findByText('the dashboard page')).toBeInTheDocument()
  })
})
