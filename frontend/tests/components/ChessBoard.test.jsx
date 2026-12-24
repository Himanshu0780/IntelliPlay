import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import ChessBoard from '../../src/components/games/ChessBoard'
import PromotionDialog from '../../src/components/games/PromotionDialog'
import { BOARD_COLORS } from '../../src/components/games/chessPieces'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const BLACK_IN_CHECK = 'r1bqkb1r/pppp1Qpp/2n2n2/4p3/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 0 4'
const WHITE_IN_CHECK = '4k3/8/8/8/8/8/4r3/4K3 w - - 0 1'

function renderBoard(props = {}) {
  const onSquareClick = vi.fn()
  const view = render(
    <ChessBoard fen={START} selectedSquare={null} legalDestinations={[]} lastMove={null} isCheck={false} onSquareClick={onSquareClick} {...props} />,
  )
  return { ...view, onSquareClick, board: screen.getByRole('group', { name: 'Chess board' }) }
}
const piecesOf = (board) => [...board.querySelectorAll('[data-piece]')].map((el) => el.getAttribute('data-piece'))

describe('ChessBoard', () => {
  it('has 64 squares, White at the bottom, each named for screen readers', () => {
    const { board } = renderBoard()
    const squares = within(board).getAllByRole('button')
    expect(squares).toHaveLength(64)
    expect(squares[0]).toHaveAccessibleName('a8, black rook') // top-left
    expect(squares[7]).toHaveAccessibleName('h8, black rook')
    expect(squares[56]).toHaveAccessibleName('a1, white rook') // bottom-left
    expect(squares[60]).toHaveAccessibleName('e1, white king')
    expect(screen.getByRole('button', { name: 'e4' })).toBeInTheDocument() // an empty square is just its name
  })

  it('draws 32 pieces at the start — 16 white, 16 black — as SVGs, not font glyphs', () => {
    const { board } = renderBoard()
    const pieces = piecesOf(board)
    expect(pieces).toHaveLength(32)
    expect(pieces.filter((p) => p === p.toUpperCase())).toHaveLength(16)
    expect(pieces.filter((p) => p === p.toLowerCase())).toHaveLength(16)
    expect(board.querySelectorAll('svg')).toHaveLength(32)
  })

  it('tells the page which square was clicked', async () => {
    const { onSquareClick } = renderBoard()
    await userEvent.setup().click(screen.getByRole('button', { name: 'e2, white pawn' }))
    expect(onSquareClick).toHaveBeenCalledExactlyOnceWith('e2')
  })

  it('is permanently black and white: the same squares whatever the theme', () => {
    const colours = () => {
      const { unmount, board } = renderBoard()
      const result = {
        a8: getComputedStyle(within(board).getByRole('button', { name: /^a8/ })).backgroundColor,
        a1: getComputedStyle(within(board).getByRole('button', { name: /^a1/ })).backgroundColor,
      }
      unmount()
      return result
    }
    document.documentElement.className = 'dark'
    const inDark = colours()
    document.documentElement.className = 'light'
    const inLight = colours()
    expect(inDark).toEqual(inLight)
    expect(inDark).toEqual({ a8: 'rgb(237, 237, 237)', a1: 'rgb(46, 46, 46)' }) // a8 is a light square; a1 is dark
    expect(BOARD_COLORS.lightSquare).toBe('#EDEDED')
  })

  it('numbers the ranks down the left edge and lettres the files along the bottom', () => {
    const { board } = renderBoard()
    const labels = [...board.querySelectorAll('[aria-hidden="true"]:not(svg)')].map((el) => el.textContent)
    expect(labels.slice(0, 8)).toEqual(expect.arrayContaining(['8', '1']))
    expect(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].every((letter) => labels.includes(letter))).toBe(true)
  })

  it('highlights the selected square and shows where the piece can go', () => {
    const { board } = renderBoard({ selectedSquare: 'e2', legalDestinations: ['e3', 'e4'] })
    expect(board.querySelectorAll('[data-highlight="selected"]')).toHaveLength(1)
    expect(within(screen.getByRole('button', { name: 'e2, white pawn' })).queryByText('', { selector: '[data-highlight="selected"]' })).toBeInTheDocument()
    expect(board.querySelectorAll('[data-hint="move"]')).toHaveLength(2)
    expect(board.querySelectorAll('[data-hint="capture"]')).toHaveLength(0)
  })

  it('marks a capture with a ring around the piece, not a dot', () => {
    const { board } = renderBoard({ fen: 'rnbqkbnr/pppp1ppp/8/4N3/8/8/PPPPPPPP/RNBQKB1R w KQkq - 0 1', selectedSquare: 'e5', legalDestinations: ['d7', 'c6'] })
    expect(board.querySelectorAll('[data-hint="capture"]')).toHaveLength(1) // d7 holds a black pawn
    expect(board.querySelectorAll('[data-hint="move"]')).toHaveLength(1) // c6 is empty
  })

  it('shades both squares of the last move', () => {
    const { board } = renderBoard({ lastMove: { from: 'e2', to: 'e4' } })
    expect(board.querySelectorAll('[data-highlight="last-move"]')).toHaveLength(2)
  })

  it("glows on the king that is in check — and only that king", () => {
    const black = renderBoard({ fen: BLACK_IN_CHECK, isCheck: true })
    const glows = black.board.querySelectorAll('[data-highlight="check"]')
    expect(glows).toHaveLength(1)
    expect(glows[0].closest('button')).toHaveAccessibleName('e8, black king')
    black.unmount()

    const white = renderBoard({ fen: WHITE_IN_CHECK, isCheck: true })
    expect(white.board.querySelector('[data-highlight="check"]').closest('button')).toHaveAccessibleName('e1, white king')
  })

  it('shows no glow when nobody is in check', () => {
    const { board } = renderBoard({ fen: BLACK_IN_CHECK, isCheck: false })
    expect(board.querySelectorAll('[data-highlight="check"]')).toHaveLength(0)
  })
})

describe('PromotionDialog', () => {
  function setup() {
    const onChoose = vi.fn()
    const onCancel = vi.fn()
    render(<PromotionDialog onChoose={onChoose} onCancel={onCancel} />)
    return { onChoose, onCancel, user: userEvent.setup() }
  }

  it('offers the four pieces a pawn can become, drawn as white pieces', () => {
    setup()
    const dialog = screen.getByRole('dialog', { name: 'Choose a piece to promote to' })
    expect(within(dialog).getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual(['queen', 'rook', 'bishop', 'knight'])
    expect([...dialog.querySelectorAll('[data-piece]')].map((el) => el.getAttribute('data-piece'))).toEqual(['Q', 'R', 'B', 'N'])
  })

  it.each([['queen', 'q'], ['rook', 'r'], ['bishop', 'b'], ['knight', 'n']])('choosing the %s sends "%s" (the letter the API expects)', async (name, letter) => {
    const { onChoose, user } = setup()
    await user.click(screen.getByRole('button', { name }))
    expect(onChoose).toHaveBeenCalledExactlyOnceWith(letter)
  })

  it('cancels when you click away, but not when you click inside', async () => {
    const { onCancel, user } = setup()
    await user.click(screen.getByText('Promote to'))
    expect(onCancel).not.toHaveBeenCalled()
    await user.click(screen.getByRole('dialog').parentElement)
    expect(onCancel).toHaveBeenCalledTimes(1)
  })
})
