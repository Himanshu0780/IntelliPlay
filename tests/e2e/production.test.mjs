// What a deployed copy has to get right that a development build never shows: the security headers,
// a strict Content-Security-Policy that doesn't break the app, and no dependence on third parties.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { api, createUser, seedActivity } from './lib/api.mjs'
import { APP_URL, API_URL, clickButton, launchBrowser, newDevice, open, screenshotOnFailure, waitForText } from './lib/browser.mjs'
import { SCREENS } from './lib/screens.mjs'

let browser, user
before(async () => {
  browser = await launchBrowser()
  user = await createUser('prod')
  await seedActivity(user.token)
})
after(async () => {
  await browser.close()
})

test('the app is served with a strict Content-Security-Policy and the standard security headers', { timeout: 60000 }, async () => {
  const { context, page } = await newDevice(browser)
  try {
    const response = await page.goto(`${APP_URL}/login`, { waitUntil: 'networkidle0' })
    const headers = response.headers()
    const csp = headers['content-security-policy'] ?? ''
    for (const directive of ["default-src 'self'", "script-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "font-src 'self'"]) {
      assert.ok(csp.includes(directive), `CSP should contain ${directive}\n  got: ${csp}`)
    }
    assert.ok(!/script-src[^;]*unsafe-(inline|eval)/.test(csp), 'scripts must not be allowed inline or via eval')
    assert.equal(headers['x-content-type-options'], 'nosniff')
    assert.equal(headers['x-frame-options'], 'DENY')
    assert.match(headers['referrer-policy'], /strict-origin/)
    assert.match(headers['permissions-policy'], /camera=\(\)/)
    assert.match(headers['strict-transport-security'], /max-age=\d{7,}/)
  } finally {
    await context.close()
  }
})

test('every screen works under the Content-Security-Policy, with zero violations', { timeout: 240000 }, async () => {
  const violations = []
  for (const [name, signedIn, goTo] of SCREENS) {
    const { context, page } = await newDevice(browser, { token: signedIn ? user.token : null })
    await page.evaluateOnNewDocument(() => {
      window.__violations = []
      document.addEventListener('securitypolicyviolation', (e) => window.__violations.push(`${e.violatedDirective} blocked ${e.blockedURI}`))
    })
    page.on('console', (message) => {
      if (/content security policy/i.test(message.text())) violations.push(`${name}: ${message.text().slice(0, 160)}`)
    })
    try {
      await goTo(page)
      for (const v of await page.evaluate(() => window.__violations)) violations.push(`${name}: ${v}`)
    } finally {
      await context.close()
    }
  }
  assert.deepEqual(violations, [], `CSP violations:\n  ${violations.join('\n  ')}`)
})

test('nothing is loaded from third parties: the fonts and every asset come from the app itself', { timeout: 120000 }, async () => {
  const allowed = new Set([new URL(APP_URL).origin, new URL(API_URL).origin])
  const strangers = new Set()
  const { context, page } = await newDevice(browser, { token: user.token })
  page.on('request', (request) => {
    const url = request.url()
    if (url.startsWith('data:') || url.startsWith('blob:')) return
    if (!allowed.has(new URL(url).origin)) strangers.add(url)
  })
  try {
    for (const path of ['/dashboard', '/chess', '/sudoku', '/settings']) await open(page, path)

    assert.deepEqual([...strangers], [], 'requests to other origins')
    const fonts = await page.evaluate(async () => {
      await document.fonts.ready
      return {
        body: getComputedStyle(document.body).fontFamily,
        heading: getComputedStyle(document.querySelector('h1, h2')).fontFamily,
        inter: document.fonts.check('16px "Inter Variable"'),
        jakarta: document.fonts.check('16px "Plus Jakarta Sans Variable"'),
      }
    })
    assert.match(fonts.body, /^"?Inter Variable/)
    assert.match(fonts.heading, /Plus Jakarta Sans Variable/)
    assert.ok(fonts.inter && fonts.jakarta, 'both self-hosted fonts must actually load')
  } finally {
    await context.close()
  }
})

test('after too many wrong passwords, the real sign-in form says to wait — it does not claim the password is wrong', { timeout: 90000 }, async () => {
  const locked = await createUser('locked')
  for (let attempt = 0; attempt < 8; attempt++) {
    assert.equal((await api('POST', '/auth/login', { body: { email: locked.email, password: 'definitely-wrong-1' } })).status, 401)
  }
  const refused = await api('POST', '/auth/login', { body: { email: locked.email, password: locked.password } })
  assert.equal(refused.status, 429, 'even the right password is refused while locked')

  const { context, page } = await newDevice(browser)
  try {
    await screenshotOnFailure(page, 'lockout', async () => {
      await open(page, '/login')
      await page.type('input[type="email"]', locked.email)
      await page.type('input[type="password"]', locked.password)
      await clickButton(page, 'Sign in')
      await waitForText(page, 'Too many attempts')
      const alert = await page.$eval('[role="alert"]', (el) => el.innerText)
      assert.ok(!/incorrect/i.test(alert), `should not say the password is incorrect: ${alert}`)
      assert.match(alert, /try again in \d+ seconds?/)
      assert.ok(page.url().endsWith('/login'), 'still signed out')
    })
  } finally {
    await context.close()
  }

  // Someone else is unaffected.
  const bystander = await createUser('bystander')
  assert.equal((await api('POST', '/auth/login', { body: { email: bystander.email, password: bystander.password } })).status, 200)
})
