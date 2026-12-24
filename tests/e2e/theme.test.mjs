import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createUser } from './lib/api.mjs'
import { APP_URL, THEME_KEY, clickButton, launchBrowser, newDevice, open, screenshotOnFailure, waitForPath } from './lib/browser.mjs'

let browser
before(async () => {
  browser = await launchBrowser()
})
after(async () => {
  await browser.close()
})

const BACKGROUND = { dark: 'rgb(11, 15, 23)', light: 'rgb(250, 250, 252)' }
const readTheme = (page) =>
  page.evaluate(() => ({
    htmlClass: document.documentElement.className,
    background: getComputedStyle(document.body).backgroundColor,
    colorScheme: getComputedStyle(document.documentElement).colorScheme,
    saved: window.localStorage.getItem('intelliplay-theme'),
  }))

for (const theme of ['dark', 'light']) {
  test(`no flash: a saved ${theme} theme is painted before the app's JavaScript has even loaded`, { timeout: 60000 }, async () => {
    const { context, page } = await newDevice(browser, { theme })
    try {
      await screenshotOnFailure(page, `flash-${theme}`, async () => {
        await open(page, '/login') // first visit: the theme is now saved
        await page.setRequestInterception(true)
        // Hold the app's scripts back, so we see exactly what the browser paints before React runs.
        page.on('request', (req) => (/\/assets\/.*\.js/.test(req.url()) ? setTimeout(() => req.continue(), 1500) : req.continue()))
        await page.reload({ waitUntil: 'domcontentloaded' })

        const before = await readTheme(page)
        assert.match(before.htmlClass, new RegExp(`\\b${theme}\\b`))
        assert.equal(before.background, BACKGROUND[theme], 'the page must already have the right background')
        assert.equal(before.colorScheme, theme, 'native controls must already be themed')

        await page.waitForFunction(() => document.querySelector('#root')?.children.length > 0, { timeout: 10000 })
        assert.equal((await readTheme(page)).background, BACKGROUND[theme], 'and it must not change when the app starts')
      })
    } finally {
      await context.close()
    }
  })
}

test('a first-time visitor gets dark, and nothing is saved until they actually choose', { timeout: 60000 }, async () => {
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  try {
    await page.goto(`${APP_URL}/login`, { waitUntil: 'networkidle0' })
    const state = await readTheme(page)
    assert.match(state.htmlClass, /\bdark\b/)
    assert.equal(state.saved, null)
  } finally {
    await context.close()
  }
})

test('the top-bar toggle switches the whole app, and the choice survives a reload', { timeout: 60000 }, async () => {
  const user = await createUser('toggle')
  const { context, page } = await newDevice(browser, { token: user.token, theme: 'dark' })
  try {
    await screenshotOnFailure(page, 'toggle', async () => {
      await open(page, '/dashboard')
      assert.equal((await readTheme(page)).background, BACKGROUND.dark)

      await page.click('button[aria-label="Toggle theme"]')
      await page.waitForFunction(() => document.documentElement.classList.contains('light'))
      await new Promise((r) => setTimeout(r, 500)) // let the crossfade finish
      let state = await readTheme(page)
      assert.equal(state.background, BACKGROUND.light)
      assert.equal(state.colorScheme, 'light')
      assert.equal(state.saved, 'light')

      await page.reload({ waitUntil: 'networkidle0' })
      state = await readTheme(page)
      assert.match(state.htmlClass, /\blight\b/)
      assert.equal(state.background, BACKGROUND.light)

      await page.click('button[aria-label="Toggle theme"]')
      await page.waitForFunction(() => document.documentElement.classList.contains('dark'))
      assert.equal((await readTheme(page)).saved, 'dark')
    })
  } finally {
    await context.close()
  }
})

test('the Dark and Light buttons in Settings switch the theme too', { timeout: 60000 }, async () => {
  const user = await createUser('settheme')
  const { context, page } = await newDevice(browser, { token: user.token, theme: 'dark' })
  try {
    await screenshotOnFailure(page, 'settings-theme', async () => {
      await open(page, '/settings')
      await clickButton(page, 'Light')
      await page.waitForFunction(() => document.documentElement.classList.contains('light'))
      assert.equal((await readTheme(page)).saved, 'light')
      await clickButton(page, 'Dark')
      await page.waitForFunction(() => document.documentElement.classList.contains('dark'))
      assert.equal((await readTheme(page)).saved, 'dark')
    })
  } finally {
    await context.close()
  }
})

test('a theme change in one tab applies to your other open tabs', { timeout: 60000 }, async () => {
  const user = await createUser('tabs')
  const { context, page: tabA } = await newDevice(browser, { token: user.token, theme: 'dark' })
  try {
    const tabB = await context.newPage() // same browser, same storage
    await open(tabA, '/dashboard')
    await open(tabB, '/dashboard')
    await tabB.click('button[aria-label="Toggle theme"]')
    await tabA.waitForFunction(() => document.documentElement.classList.contains('light'), { timeout: 5000 })
    assert.equal((await readTheme(tabA)).colorScheme, 'light')
  } finally {
    await context.close()
  }
})
