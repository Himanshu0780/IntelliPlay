import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { apiMock } = vi.hoisted(() => ({ apiMock: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }))
vi.mock('../../src/services/api', async (importOriginal) => ({ ...(await importOriginal()), default: apiMock }))

import ResetStatisticsSection from '../../src/components/settings/ResetStatisticsSection'

const RESULT = { matches_deleted: 4, sudoku_sessions_deleted: 2, achievements_reset: 0 }

function setup({ games = 4, puzzles = 2 } = {}) {
  apiMock.get.mockResolvedValue({ data: { games_played: games, sudoku_solved: puzzles } })
  const user = userEvent.setup()
  render(<ResetStatisticsSection />)
  return user
}

async function openDialog(user) {
  await user.click(await screen.findByRole('button', { name: /reset statistics…/i }))
  return screen.findByRole('dialog')
}

beforeEach(() => {
  apiMock.get.mockReset()
  apiMock.post.mockReset()
})

describe('ResetStatisticsSection', () => {
  it('says exactly what is about to be lost, in the right plurals', async () => {
    const user = setup({ games: 4, puzzles: 2 })
    const dialog = await openDialog(user)
    await waitFor(() => expect(dialog).toHaveTextContent('4 games and 2 solved Sudoku puzzles'))
    expect(dialog).toHaveTextContent("It can't be undone.")
  })

  it('uses the singular for exactly one of each', async () => {
    const user = setup({ games: 1, puzzles: 1 })
    const dialog = await openDialog(user)
    await waitFor(() => expect(dialog).toHaveTextContent('1 game and 1 solved Sudoku puzzle)'))
  })

  it('deletes nothing until you confirm: Cancel just closes it', async () => {
    const user = setup()
    const dialog = await openDialog(user)
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(apiMock.post).not.toHaveBeenCalled()
  })

  it('confirming sends the request, closes the dialog, and reports what was deleted', async () => {
    apiMock.post.mockResolvedValue({ data: RESULT })
    const user = setup()
    const dialog = await openDialog(user)
    await user.click(within(dialog).getByRole('button', { name: 'Reset statistics' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Done — deleted 4 games and 2 Sudoku sessions.')
    expect(apiMock.post).toHaveBeenCalledWith('/settings/reset-statistics', { include_achievements: false })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(apiMock.get).toHaveBeenCalledTimes(2) // the profile numbers are refreshed afterwards
  })

  it('re-locks achievements only if you tick the box, and says how many', async () => {
    apiMock.post.mockResolvedValue({ data: { ...RESULT, achievements_reset: 3 } })
    const user = setup()
    const dialog = await openDialog(user)
    await user.click(within(dialog).getByRole('checkbox', { name: /also lock my achievements/i }))
    await user.click(within(dialog).getByRole('button', { name: 'Reset statistics' }))

    expect(await screen.findByRole('status')).toHaveTextContent('re-locked 3 achievements')
    expect(apiMock.post).toHaveBeenCalledWith('/settings/reset-statistics', { include_achievements: true })
  })

  it('never carries a ticked "lock achievements" box over into the next time the dialog opens', async () => {
    const user = setup()
    let dialog = await openDialog(user)
    await user.click(within(dialog).getByRole('checkbox', { name: /also lock my achievements/i }))
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    dialog = await openDialog(user)
    expect(within(dialog).getByRole('checkbox', { name: /also lock my achievements/i })).not.toBeChecked()
  })

  it.each([
    ['the server fails', { response: { status: 500 } }, 'Nothing was deleted — please try again.'],
    ['the network is down', { request: {} }, 'Unable to connect to the server. Nothing was deleted.'],
  ])('when %s: keeps the dialog open and promises nothing was deleted', async (_name, rejection, message) => {
    apiMock.post.mockRejectedValue(rejection)
    const user = setup()
    const dialog = await openDialog(user)
    await user.click(within(dialog).getByRole('button', { name: 'Reset statistics' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument() // no "Done"
  })
})
