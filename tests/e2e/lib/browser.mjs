import puppeteer from 'puppeteer-core'

export const APP_URL = process.env.E2E_URL ?? 'http://localhost:5173'
export const API_URL = process.env.E2E_API ?? 'http://localhost:8000/api'
// Must match frontend/src/utils/token.js and context/ThemeContext.jsx.
export const TOKEN_KEY = 'intelliplay-token'
export const THEME_KEY = 'intelliplay-theme'

async function resolveBrowser() {
  // Your own Chrome/Chromium wins if you point at one...
  if (process.env.CHROME_PATH) return { executablePath: process.env.CHROME_PATH, headless: true }
  // ...otherwise use the Chromium bundled with the optional @sparticuz/chromium package.
  try {
    const { default: chromium } = await import('@sparticuz/chromium')
    return { executablePath: await chromium.executablePath(), headless: 'shell' }
  } catch {
    throw new Error(
      'No browser found. Set CHROME_PATH to a Chrome/Chromium executable (e.g. /usr/bin/google-chrome), ' +
        'or run `npm install` in tests/e2e so the bundled @sparticuz/chromium is available.',
    )
  }
}

export async function launchBrowser() {
  const { executablePath, headless } = await resolveBrowser()
  return puppeteer.launch({
    executablePath,
    headless,
    // --no-sandbox is for CI/containers where the sandbox can't start. These tests only ever visit your own local app.
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--no-zygote'],
  })
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** A fresh, isolated browser "device" (its own storage), optionally already signed in. */
export async function newDevice(browser, { token = null, theme = 'dark', viewport = { width: 1280, height: 800 } } = {}) {
  const context = await browser.createBrowserContext()
  const page = await context.newPage()
  await page.setViewport(viewport)
  // Seed storage before ANY page script runs (so the app can't race it), but only
  // once per tab: a sessionStorage marker survives reloads and navigations within
  // the tab, so a logout or a password change isn't silently undone at the next refresh
  // the way re-seeding on every load would.
  await page.evaluateOnNewDocument(
    (tokenKey, themeKey, tokenValue, themeValue) => {
      try {
        if (window.sessionStorage.getItem('__e2e_seeded')) return
        window.sessionStorage.setItem('__e2e_seeded', '1')
        if (tokenValue) window.localStorage.setItem(tokenKey, tokenValue)
        window.localStorage.setItem(themeKey, themeValue)
      } catch {
        /* about:blank and other opaque origins have no storage */
      }
    },
    TOKEN_KEY,
    THEME_KEY,
    token,
    theme,
  )
  return { context, page }
}

export async function open(page, path) {
  await page.goto(`${APP_URL}${path}`, { waitUntil: 'networkidle0' })
}

/** Everything the user can currently read on the page. */
export const pageText = (page) => page.evaluate(() => document.body.innerText)

/** Waits until `text` is on screen. innerText is what the user READS — so CSS like
 * `uppercase` applies ("ACHIEVEMENT UNLOCKED"); pass ignoreCase for text styled that way. */
export async function waitForText(page, text, { timeout = 10000, ignoreCase = false } = {}) {
  await page.waitForFunction(
    (t, ci) => (ci ? document.body.innerText.toLowerCase().includes(t.toLowerCase()) : document.body.innerText.includes(t)),
    { timeout },
    text,
    ignoreCase,
  )
}

export async function waitForGone(page, text, { timeout = 10000 } = {}) {
  await page.waitForFunction((t) => !document.body.innerText.includes(t), { timeout }, text)
}

/** The first handle a person could actually click: one that takes up space on the page.
 * (The DOM holds hidden duplicates — e.g. the desktop sidebar while on a phone — which
 * have no layout. Below-the-fold elements DO have layout: you'd just scroll to them.) */
async function firstVisible(handles) {
  for (const handle of handles) {
    const box = await handle.boundingBox()
    if (box && box.width > 0 && box.height > 0) return handle
  }
  return null
}

/** Click the first visible <button> whose text contains `text`. */
export async function clickButton(page, text) {
  const button = await firstVisible(await page.$$(`xpath/.//button[contains(normalize-space(.), "${text}")]`))
  if (!button) throw new Error(`No visible button containing "${text}" on ${page.url()}`)
  await button.click()
}

export const pathOf = (page) => new URL(page.url()).pathname
export async function waitForPath(page, path, { timeout = 10000 } = {}) {
  await page.waitForFunction((p) => window.location.pathname === p, { timeout }, path)
}

/** Runs a test body; if it throws, saves a screenshot of what the browser was showing, then rethrows. */
export async function screenshotOnFailure(page, name, body) {
  try {
    return await body()
  } catch (error) {
    const { mkdirSync } = await import('node:fs')
    const dir = new URL('../screenshots/failures/', import.meta.url).pathname
    mkdirSync(dir, { recursive: true })
    await page.screenshot({ path: `${dir}${name.replace(/\W+/g, '-')}.png` }).catch(() => {})
    error.message += `\n  (browser was at ${page.url()}; screenshot saved in tests/e2e/screenshots/failures/)`
    throw error
  }
}

/** Click the first link (<a>) whose visible text is exactly `text` — client-side navigation, no page reload. */
export async function clickLink(page, text) {
  const link = await firstVisible(await page.$$(`xpath/.//a[normalize-space(.)="${text}"]`))
  if (!link) throw new Error(`No visible link "${text}" on ${page.url()}`)
  await link.click()
}

/** Waits until `selector` exists AND has finished animating in — i.e. neither it nor any ancestor is still partly
 * transparent. Measuring colour or contrast on something mid-fade reads the half-transparent colours, which look
 * like contrast failures that aren't there. */
export async function waitForSettled(page, selector, { timeout = 10000 } = {}) {
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel)
      if (!el) return false
      for (let node = el; node; node = node.parentElement) if (Number(getComputedStyle(node).opacity) < 1) return false
      return true
    },
    { timeout },
    selector,
  )
}
