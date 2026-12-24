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

async function withDevice(name, options, body) {
  const { context, page } = await newDevice(browser, options)
  try {
    await screenshotOnFailure(page, name, () => body(page))
  } finally {
    await context.close()
  }
}

test('chess: you move, the AI answers, Undo takes the round back, and resigning records a loss', { timeout: 90000 }, async () => {
  const user = await createUser('chess')
  await withDevice('chess', { token: user.token }, async (page) => {
    await open(page, '/chess')

    // 1. e4 — then the AI replies, and both moves are listed.
    await page.click('button[aria-label^="e2,"]')
    await page.click('button[aria-label="e4"]')
    await page.waitForFunction(() => /1\.\s*e4\s+\S+/.test(document.body.innerText), { timeout: 15000 })

    // Undo rewinds your move AND the reply: the pawn is back on e2.
    await clickButton(page, 'Undo')
    await waitForText(page, 'No moves yet')
    assert.ok(await page.$('button[aria-label^="e2,"]'), 'the pawn should be back on e2')
    assert.ok(await page.$('button[aria-label="e4"]'), 'e4 should be empty again')

    // Resigning needs a second, confirming click, then it's recorded as a loss.
    await clickButton(page, 'Resign')
    await clickButton(page, 'Confirm Resign')
    await waitForText(page, 'You resigned — AI wins')
    const matches = (await api('GET', '/matches?game_type=chess', { token: user.token })).json
    assert.equal(matches.length, 1)
    assert.equal(matches[0].result, 'loss')
  })
})

test('sudoku: Hint fills exactly one cell, and Solve finishes the puzzle — kept in the history, but credited to nobody', { timeout: 90000 }, async () => {
  const user = await createUser('sudokusolve')
  await withDevice('sudoku-solver', { token: user.token }, async (page) => {
    await open(page, '/sudoku')
    await page.waitForSelector('[role="grid"]')
    const emptyCells = () => page.$$eval('[role="grid"] button[aria-label$=", empty"]', (cells) => cells.length)

    const empties = await emptyCells()
    assert.ok(empties > 30 && empties < 81, `a real puzzle has some clues, got ${81 - empties}`)

    // Hint: select an empty cell, ask, and exactly one more cell is filled in.
    await page.click('[role="grid"] button[aria-label$=", empty"]')
    await clickButton(page, 'Hint')
    await page.waitForFunction((n) => document.querySelectorAll('[role="grid"] button[aria-label$=", empty"]').length === n - 1, { timeout: 10000 }, empties)

    // Solve: the whole grid fills in — but the page says the SOLVER did it, with no fanfare and no achievement.
    await clickButton(page, 'Solve')
    await waitForText(page, 'The solver finished this one')
    assert.equal(await emptyCells(), 0)
    assert.doesNotMatch(await pageText(page), /Solved in/, 'no celebration for a puzzle the machine solved')
    await new Promise((r) => setTimeout(r, 1500)) // long enough for a toast to have appeared, if one were coming
    assert.doesNotMatch(await pageText(page), /achievement unlocked/i)

    // What happened is on record...
    const history = (await api('GET', '/sudoku/history', { token: user.token })).json
    assert.equal(history.length, 1)
    assert.deepEqual([history[0].algorithm, history[0].completion_status], ['backtracking', 'completed'])
    // ...but it earned nothing and counts as no solved puzzle.
    const achievements = (await api('GET', '/achievements', { token: user.token })).json
    assert.deepEqual(achievements.filter((a) => a.unlocked).map((a) => a.key), [])
    assert.equal((await api('GET', '/dashboard', { token: user.token })).json.statistics.sudoku_solved, 0)

    // The dashboard labels it honestly.
    await open(page, '/dashboard')
    await waitForText(page, 'Solved by solver')
  })
})

test('sudoku: solving it yourself, cell by cell, is what counts — and earns the achievement', { timeout: 120000 }, async () => {
  const user = await createUser('sudokuplayer')
  await withDevice('sudoku-player', { token: user.token }, async (page) => {
    await open(page, '/sudoku')
    await page.waitForSelector('[role="grid"]')

    // Read the puzzle off the screen, ask the API for its solution, then play every empty cell with the keyboard.
    const labels = await page.$$eval('[role="grid"] button', (cells) => cells.map((cell) => cell.getAttribute('aria-label')))
    const puzzle = Array.from({ length: 9 }, () => Array(9).fill(0))
    for (const label of labels) {
      const [, row, col, value] = label.match(/Row (\d), column (\d), (empty|\d)/)
      if (value !== 'empty') puzzle[row - 1][col - 1] = Number(value)
    }
    const { solution } = (await api('POST', '/sudoku/solve', { token: user.token, body: { puzzle, algorithm: 'backtracking' } })).json
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (puzzle[r][c] !== 0) continue
        await page.click(`[role="grid"] button[aria-label="Row ${r + 1}, column ${c + 1}, empty"]`)
        await page.keyboard.press(String(solution[r][c]))
      }
    }

    await waitForText(page, 'Solved in')
    await waitForText(page, 'Achievement Unlocked', { ignoreCase: true })
    await waitForText(page, 'Sudoku Starter')

    const history = (await api('GET', '/sudoku/history', { token: user.token })).json
    assert.deepEqual(history.map((h) => [h.algorithm, h.completion_status]), [['manual', 'completed']])
    assert.equal((await api('GET', '/dashboard', { token: user.token })).json.statistics.sudoku_solved, 1)
  })
})
