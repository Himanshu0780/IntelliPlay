// Every screen worth checking, in a state worth checking — shared by the accessibility audit and
// the production checks. [name, needs a signed-in user?, how to get the page into that state]
import { clickButton, open, sleep, waitForSettled, waitForText } from './browser.mjs'

export const SCREENS = [
  ['login', false, (page) => open(page, '/login')],
  ['login (error shown)', false, async (page) => {
    await open(page, '/login')
    await page.type('input[type="email"]', 'nobody@example.com')
    await page.type('input[type="password"]', 'wrong-password')
    await clickButton(page, 'Sign in')
    await waitForText(page, 'Incorrect')
  }],
  ['register', false, (page) => open(page, '/register')],
  ['dashboard', true, async (page) => { await open(page, '/dashboard'); await sleep(600) }],
  ['tic-tac-toe', true, async (page) => {
    await open(page, '/tictactoe')
    await page.click('button[aria-label="Cell 5, empty"]')
    await page.waitForSelector('button[aria-label$=", O"]')
  }],
  ['chess', true, async (page) => {
    await open(page, '/chess')
    await page.click('button[aria-label^="e2,"]')
    await page.click('button[aria-label="e4"]')
    await waitForText(page, 'e4')
    await sleep(1200)
  }],
  ['sudoku', true, async (page) => { await open(page, '/sudoku'); await page.waitForSelector('[role="grid"]') }],
  ['statistics', true, async (page) => { await open(page, '/statistics'); await sleep(1500) }],
  ['profile', true, (page) => open(page, '/profile')],
  ['profile: match history', true, async (page) => { await open(page, '/profile'); await clickButton(page, 'Match History'); await sleep(500) }],
  ['profile: sudoku history', true, async (page) => { await open(page, '/profile'); await clickButton(page, 'Sudoku History'); await sleep(500) }],
  ['profile: achievements', true, async (page) => { await open(page, '/profile'); await clickButton(page, 'Achievements'); await sleep(500) }],
  ['notifications panel', true, async (page) => {
    await open(page, '/dashboard')
    await page.click('button[aria-label="Notifications"]')
    await waitForText(page, 'Your latest achievements')
    await page.waitForSelector('[aria-label="Your latest achievements"] li')
    await waitForSettled(page, '[aria-label="Your latest achievements"]') // it fades in: measure it once it has
  }],
  ['settings', true, (page) => open(page, '/settings')],
  ['settings: reset dialog', true, async (page) => {
    await open(page, '/settings')
    await clickButton(page, 'Reset statistics')
    await waitForText(page, 'Reset your statistics?')
    await waitForSettled(page, '[role="dialog"]')
  }],
]

