import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { apiMock } = vi.hoisted(() => ({ apiMock: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }))
vi.mock('../../src/services/api', async (importOriginal) => ({ ...(await importOriginal()), default: apiMock }))

import NotificationsPanel from '../../src/components/layout/NotificationsPanel'

const achievement = (title, unlockedAt) => ({
  key: title.toLowerCase().replace(/\W+/g, '_'), title, description: '', unlocked: Boolean(unlockedAt), unlocked_at: unlockedAt ?? null,
  progress: unlockedAt ? 1 : 0, threshold: 1,
})

function renderPanel(onNavigate = vi.fn()) {
  render(
    <MemoryRouter>
      <NotificationsPanel onNavigate={onNavigate} />
    </MemoryRouter>,
  )
  return { onNavigate, user: userEvent.setup() }
}
const titles = () => within(screen.getByRole('region', { name: 'Your latest achievements' })).queryAllByRole('listitem').map((li) => li.querySelector('span span').textContent)

beforeEach(() => {
  apiMock.get.mockReset() // (a block body: a hook that RETURNS a function makes Vitest run it as cleanup)
})

describe('NotificationsPanel (the bell)', () => {
  it('shows a loading state, then the achievements', async () => {
    let resolve
    apiMock.get.mockReturnValue(new Promise((r) => (resolve = r)))
    renderPanel()
    expect(screen.getByRole('status')).toHaveTextContent('Loading')
    await act(async () => resolve({ data: [achievement('First Victory', '2026-11-21T10:00:00')] }))
    expect(titles()).toEqual(['First Victory'])
    expect(apiMock.get).toHaveBeenCalledWith('/achievements')
  })

  it('lists only what you have unlocked, newest first, at most five', async () => {
    const unlocked = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name, i) => achievement(`Ach ${name}`, `2026-11-0${i + 1}T10:00:00`))
    apiMock.get.mockResolvedValue({ data: [achievement('Still Locked'), ...unlocked, achievement('Also Locked')] })
    renderPanel()
    await screen.findByRole('list')
    expect(titles()).toEqual(['Ach G', 'Ach F', 'Ach E', 'Ach D', 'Ach C']) // A and B are older than the five shown
    expect(screen.queryByText(/Locked/)).not.toBeInTheDocument()
  })

  it('keeps the order stable when two achievements were unlocked by the same game', async () => {
    apiMock.get.mockResolvedValue({ data: [achievement('Perfect Victory', '2026-11-21T10:00:00'), achievement('First Victory', '2026-11-21T10:00:00')] })
    renderPanel()
    await screen.findByRole('list')
    expect(titles()).toEqual(['First Victory', 'Perfect Victory'])
  })

  it('says so honestly when you have nothing yet', async () => {
    apiMock.get.mockResolvedValue({ data: [achievement('First Victory'), achievement('Chess Beginner')] })
    renderPanel()
    expect(await screen.findByText('Achievements you unlock by playing will appear here.')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('reports a failure instead of pretending there is nothing', async () => {
    apiMock.get.mockRejectedValue(new Error('network'))
    renderPanel()
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load your achievements.')
  })

  it('links to the full list and closes the popover when you follow it', async () => {
    apiMock.get.mockResolvedValue({ data: [] })
    const { onNavigate, user } = renderPanel()
    const link = await screen.findByRole('link', { name: 'See all achievements' })
    expect(link).toHaveAttribute('href', '/profile')
    await user.click(link)
    expect(onNavigate).toHaveBeenCalledTimes(1)
  })
})
