import { clickButton, open } from './browser.mjs'

export async function signInThroughForm(page, { email, password }) {
  await open(page, '/login')
  await page.type('input[type="email"]', email)
  await page.type('input[type="password"]', password)
  await clickButton(page, 'Sign in')
}

/** The switch labelled `labelText` (see components/ui/Switch.jsx: <label for> → <button role=switch>). */
async function findSwitch(page, labelText) {
  const handle = await page.evaluateHandle((text) => {
    const label = [...document.querySelectorAll('label')].find((l) => l.textContent.trim() === text)
    return label ? document.getElementById(label.htmlFor) : null
  }, labelText)
  const element = handle.asElement()
  if (!element) throw new Error(`No switch labelled "${labelText}"`)
  return element
}

export async function clickSwitch(page, labelText) {
  await (await findSwitch(page, labelText)).click()
}

export async function isSwitchOn(page, labelText) {
  const element = await findSwitch(page, labelText)
  return (await element.evaluate((el) => el.getAttribute('aria-checked'))) === 'true'
}

/** Click one option of a SegmentedControl, found by the control's label (e.g. "Default difficulty" → "Hard"). */
export async function clickRadio(page, groupLabel, optionText) {
  const handle = await page.evaluateHandle(
    (group, option) => {
      const title = [...document.querySelectorAll('p')].find((p) => p.textContent.trim() === group)
      const radiogroup = title && document.querySelector(`[role="radiogroup"][aria-labelledby="${title.id}"]`)
      return radiogroup && [...radiogroup.querySelectorAll('button')].find((b) => b.textContent.trim() === option)
    },
    groupLabel,
    optionText,
  )
  const element = handle.asElement()
  if (!element) throw new Error(`No "${optionText}" option in "${groupLabel}"`)
  await element.click()
}

export async function isRadioSelected(page, groupLabel, optionText) {
  const handle = await page.evaluateHandle(
    (group, option) => {
      const title = [...document.querySelectorAll('p')].find((p) => p.textContent.trim() === group)
      const radiogroup = title && document.querySelector(`[role="radiogroup"][aria-labelledby="${title.id}"]`)
      return radiogroup && [...radiogroup.querySelectorAll('button')].find((b) => b.textContent.trim() === option)
    },
    groupLabel,
    optionText,
  )
  return (await handle.asElement().evaluate((el) => el.getAttribute('aria-checked'))) === 'true'
}

/** The difficulty buttons on a game page expose which one is selected via aria-pressed. */
export function selectedDifficulty(page) {
  return page.evaluate(() => {
    const pressed = [...document.querySelectorAll('button[aria-pressed="true"]')]
    return pressed.map((b) => b.innerText.trim())[0] ?? null // innerText: what the user actually sees ("Hard", not the raw "hard")
  })
}

/** Click a button inside the open dialog (so it can't be confused with a same-named button behind it). */
export async function clickInDialog(page, text) {
  const [button] = await page.$$(`xpath/.//*[@role="dialog"]//button[contains(normalize-space(.), "${text}")]`)
  if (!button) throw new Error(`No "${text}" button in the dialog`)
  await button.click()
}
