// Captures every screen of the real app (dark + light, desktop + mobile) for a
// visual review. Usage: bash tests/e2e/run-local.sh screenshots
// Output goes to tests/e2e/screenshots/ (git-ignored) or $SHOT_DIR.
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { clickButton, launchBrowser, newDevice, open, sleep, waitForText } from './lib/browser.mjs'
import { createUser, seedActivity } from './lib/api.mjs'

const OUT = process.env.SHOT_DIR ?? fileURLToPath(new URL('./screenshots/', import.meta.url))
mkdirSync(OUT, { recursive: true })

const DESKTOP = { width: 1280, height: 800 }
const MOBILE = { width: 390, height: 844, isMobile: true, hasTouch: true }

const browser = await launchBrowser()
const user = await createUser('shots')
await seedActivity(user.token)

async function shot(page, name) {
  await sleep(700) // let entrance animations and charts settle
  await page.screenshot({ path: `${OUT}/${name}.png` })
  console.log('  captured', name)
}

async function signedOut(theme, viewport, prefix) {
  const { context, page } = await newDevice(browser, { theme, viewport })
  await open(page, '/login')
  await shot(page, `${prefix}-login`)
  await open(page, '/register')
  await shot(page, `${prefix}-register`)
  await context.close()
}

async function signedIn(theme, viewport, prefix, screens) {
  const { context, page } = await newDevice(browser, { token: user.token, theme, viewport })
  const errors = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && errors.push(`console.error: ${m.text()}`))

  for (const screen of screens) await screen(page, prefix)
  await context.close()
  if (errors.length) console.log(`  !! browser errors on ${prefix}:\n     ` + [...new Set(errors)].join('\n     '))
}

const visit = (path, name, after) => async (page, prefix) => {
  await open(page, path)
  if (after) await after(page)
  await shot(page, `${prefix}-${name}`)
}

const playTicTacToe = async (page) => {
  await page.click('button[aria-label="Cell 5, empty"]')
  await page.waitForSelector('button[aria-label$=", O"]')
}
const playChess = async (page) => {
  await page.click('button[aria-label^="e2,"]')
  await page.click('button[aria-label="e4"]')
  await waitForText(page, 'e4')
  await sleep(1200)
}
const profileTab = (label) => async (page) => {
  await clickButton(page, label)
  await sleep(600)
}

const ALL = [
  visit('/dashboard', 'dashboard'),
  visit('/tictactoe', 'tictactoe', playTicTacToe),
  visit('/chess', 'chess', playChess),
  visit('/sudoku', 'sudoku', (page) => page.waitForSelector('[role="grid"]')),
  visit('/statistics', 'statistics', () => sleep(1500)),
  visit('/profile', 'profile'),
  visit('/profile', 'profile-achievements', profileTab('Achievements')),
  visit('/profile', 'profile-matches', profileTab('Match History')),
  visit('/settings', 'settings'),
  visit('/settings', 'settings-reset-dialog', async (page) => {
    await clickButton(page, 'Reset statistics')
    await waitForText(page, 'Reset your statistics?')
  }),
]

console.log('desktop / dark'); await signedOut('dark', DESKTOP, 'd-dark'); await signedIn('dark', DESKTOP, 'd-dark', ALL)
console.log('desktop / light'); await signedOut('light', DESKTOP, 'd-light'); await signedIn('light', DESKTOP, 'd-light', [ALL[0], ALL[1], ALL[2], ALL[3], ALL[4], ALL[6], ALL[7], ALL[8]])
console.log('mobile / dark')
await signedOut('dark', MOBILE, 'm-dark')
await signedIn('dark', MOBILE, 'm-dark', [
  ...ALL.slice(0, 5),
  ALL[5],
  ALL[8],
  visit('/dashboard', 'drawer', async (page) => {
    const menu = await page.$('button[aria-label*="menu" i], button[aria-label*="navigation" i]')
    if (menu) await menu.click()
    else console.log('  (no menu button found)')
  }),
])

await browser.close()
console.log('done ->', OUT)
