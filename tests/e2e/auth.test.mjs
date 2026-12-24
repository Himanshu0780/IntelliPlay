import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createUser, uniqueUser } from './lib/api.mjs'
import { clickButton, clickLink, launchBrowser, newDevice, open, screenshotOnFailure, waitForPath, waitForText } from './lib/browser.mjs'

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

test('registering through the form signs you in, on an honestly empty dashboard', { timeout: 60000 }, async () => {
  const user = uniqueUser('reg')
  await withDevice('register', {}, async (page) => {
    await open(page, '/register')
    const [username, email, password, confirm] = await page.$$('input')
    await username.type(user.username)
    await email.type(user.email)
    await password.type(user.password)
    await confirm.type(user.password)
    await clickButton(page, 'Create account')

    await waitForPath(page, '/dashboard')
    await waitForText(page, user.username)
    // The recent-activity lists load after the page does — wait for them rather than race them.
    await waitForText(page, 'No games yet')
    await waitForText(page, 'No puzzles yet')
  })
})

test('a wrong password shows an error and keeps you on the login page', { timeout: 60000 }, async () => {
  const user = await createUser('wrongpw')
  await withDevice('wrong-password', {}, async (page) => {
    await open(page, '/login')
    await page.type('input[type="email"]', user.email)
    await page.type('input[type="password"]', 'definitely-not-the-password')
    await clickButton(page, 'Sign in')

    await waitForText(page, 'Incorrect email or password')
    assert.equal(new URL(page.url()).pathname, '/login')
  })
})

test('a protected page sends you to log in, then brings you back to it', { timeout: 60000 }, async () => {
  const user = await createUser('guard')
  await withDevice('guard', {}, async (page) => {
    await open(page, '/settings')
    await waitForPath(page, '/login')

    await page.type('input[type="email"]', user.email)
    await page.type('input[type="password"]', user.password)
    await clickButton(page, 'Sign in')
    await waitForPath(page, '/settings')
  })
})

test('logging out ends the session, and it stays ended after a refresh', { timeout: 60000 }, async () => {
  const user = await createUser('logout')
  await withDevice('logout', { token: user.token }, async (page) => {
    await open(page, '/settings')
    await clickButton(page, 'Log out')
    await waitForPath(page, '/login')

    await open(page, '/dashboard')
    await waitForPath(page, '/login')
  })
})

test('a stored token that no longer works sends you to log in, instead of leaving you "signed in"', { timeout: 60000 }, async () => {
  await withDevice('dead-token', { token: 'not.a.real.token' }, async (page) => {
    await open(page, '/dashboard')
    await waitForPath(page, '/login')
  })
})

test('on a phone-sized screen the menu opens a drawer that navigates', { timeout: 60000 }, async () => {
  const user = await createUser('phone')
  const viewport = { width: 390, height: 844, isMobile: true, hasTouch: true }
  await withDevice('phone-drawer', { token: user.token, viewport }, async (page) => {
    await open(page, '/dashboard')
    await page.click('button[aria-label="Open menu"]')
    await clickLink(page, 'Settings')
    await waitForPath(page, '/settings')
    await waitForText(page, 'Game Preferences')
  })
})
