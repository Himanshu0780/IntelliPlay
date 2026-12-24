import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createUser } from './lib/api.mjs'
import { launchBrowser, newDevice, open, screenshotOnFailure, sleep } from './lib/browser.mjs'

let browser
before(async () => {
  browser = await launchBrowser()
})
after(async () => {
  await browser.close()
})

const BOARD = '[role="group"][aria-label="Chess board"]'

const boardFacts = (page) =>
  page.evaluate((boardSelector) => {
    const board = document.querySelector(boardSelector)
    const background = (square) => getComputedStyle(board.querySelector(`button[aria-label^="${square}"]`)).backgroundColor
    const fillOf = (piece) => getComputedStyle(board.querySelector(`svg[data-piece="${piece}"] circle, svg[data-piece="${piece}"] path`)).fill
    return {
      lightSquare: background('a8'),
      darkSquare: background('a1'),
      pieces: [...board.querySelectorAll('svg[data-piece]')].map((el) => el.getAttribute('data-piece')),
      whitePieceFill: fillOf('P'),
      blackPieceFill: fillOf('p'),
    }
  }, BOARD)

test('the board is permanently black and white, with 32 drawn pieces, in BOTH dark and light mode', { timeout: 90000 }, async () => {
  const user = await createUser('board')
  for (const theme of ['dark', 'light']) {
    const { context, page } = await newDevice(browser, { token: user.token, theme })
    try {
      await screenshotOnFailure(page, `board-${theme}`, async () => {
        await open(page, '/chess')
        const facts = await boardFacts(page)
        assert.equal(facts.lightSquare, 'rgb(237, 237, 237)', `${theme}: light squares`)
        assert.equal(facts.darkSquare, 'rgb(46, 46, 46)', `${theme}: dark squares`)
        assert.equal(facts.pieces.length, 32)
        assert.equal(facts.pieces.filter((p) => p === p.toUpperCase()).length, 16, 'white pieces')
        assert.equal(facts.whitePieceFill, 'rgb(255, 255, 255)')
        assert.equal(facts.blackPieceFill, 'rgb(21, 21, 21)')
      })
    } finally {
      await context.close()
    }
  }
})

test('the board looks pixel-for-pixel identical in dark and light mode', { timeout: 90000 }, async () => {
  const user = await createUser('pixels')
  const shots = {}
  for (const theme of ['dark', 'light']) {
    const { context, page } = await newDevice(browser, { token: user.token, theme })
    try {
      await open(page, '/chess')
      await sleep(500)
      const box = await (await page.$(BOARD)).boundingBox()
      // Inset past the rounded corners, where the curve blends with whatever page colour is behind it.
      const clip = { x: box.x + 16, y: box.y + 16, width: box.width - 32, height: box.height - 32 }
      shots[theme] = Buffer.from(await page.screenshot({ clip }))
    } finally {
      await context.close()
    }
  }
  assert.ok(shots.dark.equals(shots.light), 'the board must not change with the theme')
})

test('picking up a piece shows where it can go — and you cannot pick up the opponent\'s', { timeout: 90000 }, async () => {
  const user = await createUser('hints')
  const { context, page } = await newDevice(browser, { token: user.token })
  const count = (selector) => page.$$eval(`${BOARD} ${selector}`, (els) => els.length)
  try {
    await screenshotOnFailure(page, 'board-hints', async () => {
      await open(page, '/chess')
      await page.click('button[aria-label="e2, white pawn"]')
      assert.equal(await count('[data-highlight="selected"]'), 1)
      assert.equal(await count('[data-hint="move"]'), 2) // e3 and e4

      await page.click('button[aria-label="e7, black pawn"]') // not yours
      assert.equal(await count('[data-highlight="selected"]'), 0)
      assert.equal(await count('[data-hint]'), 0)
    })
  } finally {
    await context.close()
  }
})

test('after a move, the most recent move is shaded and every piece is still there', { timeout: 90000 }, async () => {
  const user = await createUser('lastmove')
  const { context, page } = await newDevice(browser, { token: user.token })
  try {
    await screenshotOnFailure(page, 'board-lastmove', async () => {
      await open(page, '/chess')
      await page.click('button[aria-label="e2, white pawn"]')
      await page.click('button[aria-label="e4"]')
      await page.waitForFunction(() => /1\.\s*e4\s+\S+/.test(document.body.innerText), { timeout: 15000 })
      assert.equal(await page.$$eval(`${BOARD} [data-highlight="last-move"]`, (els) => els.length), 2)
      assert.equal(await page.$$eval(`${BOARD} svg[data-piece]`, (els) => els.length), 32)
    })
  } finally {
    await context.close()
  }
})
