import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { api, createUser } from './lib/api.mjs'
import { clickButton, launchBrowser, newDevice, open, pageText, screenshotOnFailure, waitForText } from './lib/browser.mjs'

let browser
before(async () => {
  browser = await launchBrowser()
})
after(async () => {
  await browser.close()
})

// --- a small perfect player, so the test can actually win a game against the AI ---------------------
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
const winnerOf = (b) => LINES.map(([a, c, d]) => (b[a] && b[a] === b[c] && b[a] === b[d] ? b[a] : null)).find(Boolean) ?? null

function score(board, player) {
  const winner = winnerOf(board)
  if (winner) return winner === 'X' ? 1 : -1
  if (board.every(Boolean)) return 0
  const scores = board.flatMap((cell, i) => {
    if (cell) return []
    board[i] = player
    const s = score(board, player === 'X' ? 'O' : 'X')
    board[i] = null
    return [s]
  })
  return player === 'X' ? Math.max(...scores) : Math.min(...scores)
}

function bestMoveForX(board) {
  let best = { move: -1, value: -2 }
  board.forEach((cell, i) => {
    if (cell) return
    board[i] = 'X'
    const value = score(board, 'O')
    board[i] = null
    if (value > best.value) best = { move: i, value }
  })
  return best.move
}

const readBoard = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('button[aria-label^="Cell "]')].map((cell) => {
      const state = cell.getAttribute('aria-label').split(', ')[1]
      return state === 'empty' ? null : state
    }),
  )

const RESULT = { won: 'You won! 🎉', lost: 'AI won this round', drew: "It's a draw" }
const finished = (text) => Object.values(RESULT).some((r) => text.includes(r))

/** Plays one full game as a perfect X; returns what the page said at the end. */
async function playOneGame(page) {
  for (let turn = 0; turn < 5; turn++) {
    const board = await readBoard(page)
    const marks = board.filter(Boolean).length
    await page.click(`button[aria-label="Cell ${bestMoveForX(board) + 1}, empty"]`)
    // Either the AI answers (two more marks on the board) or the game ends.
    await page.waitForFunction(
      (before, results) =>
        document.querySelectorAll('button[aria-label^="Cell "][aria-label$=", X"], button[aria-label^="Cell "][aria-label$=", O"]').length >=
          before + 2 || results.some((r) => document.body.innerText.includes(r)),
      { timeout: 10000 },
      marks,
      Object.values(RESULT),
    )
    const text = await pageText(page)
    if (finished(text)) return text
  }
  throw new Error('the game did not finish within 5 moves')
}

test('playing a real game: the AI answers, the result is recorded, and a win unlocks an achievement', { timeout: 120000 }, async () => {
  const user = await createUser('ttt')
  await api('PUT', '/settings', { token: user.token, body: { default_difficulty: 'easy' } })
  const { context, page } = await newDevice(browser, { token: user.token })

  try {
    await screenshotOnFailure(page, 'tictactoe', async () => {
      await open(page, '/tictactoe')

      // Easy plays randomly some of the time, so a perfect player wins almost — not exactly — every game.
      let won = false
      for (let game = 1; game <= 8 && !won; game++) {
        const text = await playOneGame(page)
        won = text.includes(RESULT.won)
        if (!won) await clickButton(page, 'Play Again')
      }
      assert.ok(won, 'a perfect player should beat the Easy AI within 8 games')

      // The win is celebrated...
      await waitForText(page, 'Achievement Unlocked', { ignoreCase: true })
      await waitForText(page, 'First Victory')

      // ...and recorded for real: on the dashboard, in the API, and on the profile.
      await open(page, '/dashboard')
      assert.match(await pageText(page), /Tic-Tac-Toe/)

      const matches = (await api('GET', '/matches?result=win', { token: user.token })).json
      assert.ok(matches.length >= 1 && matches[0].game_type === 'tictactoe')

      await open(page, '/profile')
      await clickButton(page, 'Achievements')
      await waitForText(page, '1 of 11 unlocked')

      // ...and the bell in the top bar lists it, from the same real data.
      await open(page, '/dashboard')
      await page.click('button[aria-label="Notifications"]')
      await page.waitForSelector('[aria-label="Your latest achievements"] li')
      const panel = await page.$eval('[aria-label="Your latest achievements"]', (el) => el.innerText)
      assert.match(panel, /First Victory/)
    })
  } finally {
    await context.close()
  }
})
