import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { api, createUser, solveSudoku, winTicTacToe } from './lib/api.mjs'
import { clickButton, clickLink, launchBrowser, newDevice, open, pageText, screenshotOnFailure, sleep, waitForGone, waitForPath, waitForText } from './lib/browser.mjs'
import { clickInDialog, clickRadio, clickSwitch, isRadioSelected, isSwitchOn, selectedDifficulty } from './lib/ui.mjs'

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

/** The UI saves optimistically, so wait until the server has actually got it. */
async function eventually(check, { timeout = 8000 } = {}) {
  const deadline = Date.now() + timeout
  for (;;) {
    const result = await check()
    if (result) return result
    if (Date.now() > deadline) throw new Error('timed out waiting for the server to reflect the change')
    await sleep(150)
  }
}

test('default difficulty is saved to your account and applied to every game, even after a reload', { timeout: 90000 }, async () => {
  const user = await createUser('prefs')
  await withDevice('default-difficulty', { token: user.token }, async (page) => {
    await open(page, '/settings')
    assert.equal(await isRadioSelected(page, 'Default difficulty', 'Medium'), true)
    await clickRadio(page, 'Default difficulty', 'Hard')
    await eventually(async () => (await api('GET', '/settings', { token: user.token })).json.default_difficulty === 'hard')

    await open(page, '/settings') // a full reload: the choice must come back from the server
    assert.equal(await isRadioSelected(page, 'Default difficulty', 'Hard'), true)

    for (const game of ['/tictactoe', '/chess', '/sudoku']) {
      await open(page, game)
      assert.equal(await selectedDifficulty(page), 'Hard', `${game} should start on Hard`)
    }
  })
})

test('turning achievement notifications off is saved, and sound starts off', { timeout: 60000 }, async () => {
  const user = await createUser('notif')
  await withDevice('notifications', { token: user.token }, async (page) => {
    await open(page, '/settings')
    assert.equal(await isSwitchOn(page, 'Achievement notifications'), true)
    assert.equal(await isSwitchOn(page, 'Sound effects'), false)

    await clickSwitch(page, 'Achievement notifications')
    await eventually(async () => (await api('GET', '/settings', { token: user.token })).json.achievement_notifications === false)

    await open(page, '/settings')
    assert.equal(await isSwitchOn(page, 'Achievement notifications'), false)
  })
})

test('a wrong current password is reported without ending your session', { timeout: 60000 }, async () => {
  const user = await createUser('wrongcur')
  await withDevice('wrong-current-password', { token: user.token }, async (page) => {
    await open(page, '/settings')
    const [current, next, confirm] = await page.$$('input[type="password"]')
    await current.type('not-my-password')
    await next.type('a-brand-new-passphrase')
    await confirm.type('a-brand-new-passphrase')
    await clickButton(page, 'Update password')

    await waitForText(page, 'Current password is incorrect.')
    assert.equal(new URL(page.url()).pathname, '/settings')
    await open(page, '/settings') // still signed in after a reload
    assert.equal(new URL(page.url()).pathname, '/settings')
  })
})

test('changing your password signs out your other devices — but not the one you changed it on', { timeout: 120000 }, async () => {
  const user = await createUser('chpw')
  const otherDeviceToken = (await api('POST', '/auth/login', { body: { email: user.email, password: user.password } })).json.access_token
  const newPassword = 'a-brand-new-passphrase'

  const phone = await newDevice(browser, { token: otherDeviceToken })
  const laptop = await newDevice(browser, { token: user.token })
  try {
    await screenshotOnFailure(phone.page, 'change-password-other-device', async () => {
      // The "phone" is signed in and sitting on the dashboard.
      await open(phone.page, '/dashboard')

      // On the "laptop", change the password.
      await open(laptop.page, '/settings')
      const [current, next, confirm] = await laptop.page.$$('input[type="password"]')
      await current.type(user.password)
      await next.type(newPassword)
      await confirm.type(newPassword)
      await clickButton(laptop.page, 'Update password')
      await waitForText(laptop.page, 'Password updated')

      // The laptop stays signed in: it adopted the fresh token.
      await open(laptop.page, '/profile')
      await waitForText(laptop.page, user.username)
      assert.equal(new URL(laptop.page.url()).pathname, '/profile')

      // The phone's next action — an ordinary click on a menu link, no reload — finds its session gone.
      await clickLink(phone.page, 'Profile')
      await waitForPath(phone.page, '/login')

      // Only the new password works from now on...
      assert.equal((await api('POST', '/auth/login', { body: { email: user.email, password: user.password } })).status, 401)

      // ...and signing back in (on the page it was sent to, so the router still remembers
      // where the phone was heading) takes it straight back to the Profile it asked for.
      await phone.page.type('input[type="email"]', user.email)
      await phone.page.type('input[type="password"]', newPassword)
      await clickButton(phone.page, 'Sign in')
      await waitForPath(phone.page, '/profile')
      await waitForText(phone.page, user.username)
    })
  } finally {
    await phone.context.close()
    await laptop.context.close()
  }
})

test('reset statistics asks first; Escape and Cancel change nothing; confirming deletes history but keeps achievements', { timeout: 120000 }, async () => {
  const user = await createUser('reset')
  await winTicTacToe(user.token, 'hard') // 1 game; unlocks First Victory + Perfect Victory
  await solveSudoku(user.token, 'easy') // 1 puzzle; unlocks Sudoku Starter
  const unlocked = async () => (await api('GET', '/achievements', { token: user.token })).json.filter((a) => a.unlocked).length
  const matchCount = async () => (await api('GET', '/matches', { token: user.token })).json.length
  assert.equal(await unlocked(), 3)

  await withDevice('reset-statistics', { token: user.token }, async (page) => {
    await open(page, '/settings')

    // The dialog says exactly what is about to be lost.
    await clickButton(page, 'Reset statistics')
    await waitForText(page, 'Reset your statistics?')
    const dialog = await page.$eval('[role="dialog"]', (el) => el.innerText)
    assert.match(dialog, /1 game and 1 solved Sudoku puzzle/)
    assert.match(dialog, /can't be undone/)

    // Escape closes it, with nothing deleted.
    await page.keyboard.press('Escape')
    await waitForGone(page, 'Reset your statistics?')
    assert.equal(await matchCount(), 1)

    // So does Cancel.
    await clickButton(page, 'Reset statistics')
    await waitForText(page, 'Reset your statistics?')
    await clickInDialog(page, 'Cancel')
    await waitForGone(page, 'Reset your statistics?')
    assert.equal(await matchCount(), 1)

    // Confirming deletes the history — and says so — but the earned achievements stay.
    await clickButton(page, 'Reset statistics')
    await clickInDialog(page, 'Reset statistics')
    await waitForText(page, 'Done — deleted 1 game and 1 Sudoku session')
    assert.equal(await matchCount(), 0)
    assert.equal(await unlocked(), 3)

    // The empty state is honest everywhere else, too.
    await open(page, '/dashboard')
    assert.match(await pageText(page), /No games yet/)

    // Ticking the box re-locks achievements as well.
    await open(page, '/settings')
    await clickButton(page, 'Reset statistics')
    await page.click('[role="dialog"] input[type="checkbox"]')
    await clickInDialog(page, 'Reset statistics')
    await waitForText(page, 're-locked 3 achievements')
    assert.equal(await unlocked(), 0)
  })
})
