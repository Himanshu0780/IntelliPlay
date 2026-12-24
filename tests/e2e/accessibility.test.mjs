// Every screen, in both themes, measured the way a browser paints it. Any text below WCAG AA
// contrast (4.5:1, or 3:1 for large text), or any form field whose edge is below 3:1, fails here.
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createUser, seedActivity } from './lib/api.mjs'
import { launchBrowser, newDevice } from './lib/browser.mjs'
import { auditFieldBoundaries, auditTextContrast } from './lib/contrast.mjs'
import { SCREENS } from './lib/screens.mjs'

let browser, user
before(async () => {
  browser = await launchBrowser()
  user = await createUser('a11y')
  await seedActivity(user.token)
})
after(async () => {
  await browser.close()
})

for (const theme of ['dark', 'light']) {
  test(`${theme} theme: all text meets WCAG AA contrast and every form field has a visible edge`, { timeout: 240000 }, async () => {
    const problems = []
    const unverified = new Set()
    for (const [name, signedIn, goTo] of SCREENS) {
      const { context, page } = await newDevice(browser, { token: signedIn ? user.token : null, theme })
      try {
        await goTo(page)
        // Make sure we measured the theme we meant to — not whichever one happened to win a race.
        assert.match(await page.evaluate(() => document.documentElement.className), new RegExp(`\\b${theme}\\b`), `${name} was not in ${theme} mode`)
        for (const f of await page.evaluate(auditTextContrast)) {
          if (f.uncertain) unverified.add(`${name}: "${f.text}" (on a gradient)`)
          else problems.push(`${name}: "${f.text}" is ${f.color} on ${f.background} = ${f.ratio}:1 (needs ${f.required}) <${f.element}>`)
        }
        for (const f of await page.evaluate(auditFieldBoundaries)) {
          problems.push(`${name}: ${f.element} edge is only ${f.ratio}:1 against ${f.around} (needs 3)`)
        }
      } finally {
        await context.close()
      }
    }
    if (unverified.size) console.log(`  (not measurable, gradient backgrounds: ${[...unverified].join('; ')})`)
    assert.deepEqual(problems, [], `\n${problems.length} contrast problem(s) in ${theme} mode:\n  ${problems.join('\n  ')}\n`)
  })
}
