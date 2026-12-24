import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import RecentSudokuList from '../../src/components/dashboard/RecentSudokuList'

const session = (id, algorithm, completion_status) => ({
  id, difficulty: 'easy', solving_time_seconds: 95, algorithm, completion_status, created_at: '2026-11-21T10:00:00',
})

describe('RecentSudokuList', () => {
  it('shows your own solve as Completed, but a puzzle the Solve button did as "Solved by solver"', () => {
    render(
      <MemoryRouter>
        <RecentSudokuList sessions={[session(1, 'manual', 'completed'), session(2, 'backtracking', 'completed'), session(3, 'csp', 'completed')]} loading={false} />
      </MemoryRouter>,
    )
    expect(screen.getAllByText('Completed')).toHaveLength(1)
    expect(screen.getAllByText('Solved by solver')).toHaveLength(2)
    expect(screen.getByText(/Manual · 1:35/)).toBeInTheDocument() // the algorithm is still shown, so the history says what happened
    expect(screen.getByText(/Backtracking · 1:35/)).toBeInTheDocument()
  })

  it('shows an abandoned puzzle as Abandoned', () => {
    render(
      <MemoryRouter>
        <RecentSudokuList sessions={[session(1, 'manual', 'abandoned')]} loading={false} />
      </MemoryRouter>,
    )
    expect(screen.getByText('Abandoned')).toBeInTheDocument()
  })
})
