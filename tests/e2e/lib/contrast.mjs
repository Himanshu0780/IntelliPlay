// Measures real WCAG contrast on the rendered page: computed colors, blended through every
// translucent background up the tree — the way a browser actually paints it.
// Both functions run INSIDE the page (pass them to page.evaluate).

const PARSE_AND_MATH = `
  const parse = (value) => {
    const legacy = value.match(/rgba?\\(([^)]+)\\)/)
    if (legacy) { const [r, g, b, a = 1] = legacy[1].split(/[\\s,/]+/).filter(Boolean).map(Number); return { r, g, b, a } }
    const modern = value.match(/color\\(srgb ([^)]+)\\)/)
    if (modern) { const [r, g, b, a = 1] = modern[1].split(/[\\s/]+/).filter(Boolean).map(Number); return { r: r * 255, g: g * 255, b: b * 255, a } }
    return null
  }
  const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 })
  const luminance = ({ r, g, b }) => { const ch = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }; return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b) }
  const ratioOf = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05) }
  const hex = ({ r, g, b }) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
  const backgroundBehind = (el) => {
    let background = { r: 255, g: 255, b: 255, a: 1 }, uncertain = false, opacity = 1
    const chain = []
    for (let e = el; e; e = e.parentElement) chain.push(e)
    for (const e of chain.reverse()) {
      const s = getComputedStyle(e)
      if (s.backgroundImage !== 'none') uncertain = true
      const c = parse(s.backgroundColor)
      if (c && c.a > 0) background = over(c, background)
      opacity *= Number(s.opacity)
    }
    return { background, uncertain, opacity }
  }
`

/** WCAG AA for text: 4.5:1 (3:1 for large text). Returns one entry per distinct failing piece of text. */
export const auditTextContrast = new Function(`
  ${PARSE_AND_MATH}
  const results = new Map()
  for (const el of document.querySelectorAll('body *')) {
    if (['SCRIPT', 'STYLE', 'OPTION', 'CANVAS', 'SVG', 'PATH'].includes(el.tagName.toUpperCase())) continue
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => n.textContent.trim()).join(' ')
    if (!own || el.getClientRects().length === 0) continue
    const style = getComputedStyle(el)
    if (style.visibility === 'hidden' || style.display === 'none') continue
    if (el.closest('[disabled], [aria-disabled="true"], fieldset:disabled')) continue // disabled controls are exempt
    const { background, uncertain, opacity } = backgroundBehind(el)
    let text = parse(style.color) ?? { r: 0, g: 0, b: 0, a: 1 }
    text = over({ ...text, a: text.a * opacity }, background)
    const size = parseFloat(style.fontSize)
    const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700)
    const required = large ? 3 : 4.5
    const ratio = ratioOf(text, background)
    if (ratio >= required) continue
    const key = own.slice(0, 40) + '|' + el.className
    if (!results.has(key)) results.set(key, {
      text: own.slice(0, 40), ratio: Math.round(ratio * 100) / 100, required, color: hex(text), background: hex(background), uncertain,
      element: el.tagName.toLowerCase() + '.' + String(el.className).split(/\\s+/).filter(Boolean).slice(0, 4).join('.'),
    })
  }
  return [...results.values()]
`)

/** WCAG 1.4.11: the edge of a form control needs 3:1 against what's around it — via its border OR its own fill. */
export const auditFieldBoundaries = new Function(`
  ${PARSE_AND_MATH}
  const failures = []
  for (const el of document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]), select, textarea, [role="switch"]')) {
    if (el.getClientRects().length === 0 || el.disabled) continue
    const s = getComputedStyle(el)
    const { background: surround } = backgroundBehind(el.parentElement)
    const fill = parse(s.backgroundColor)
    const border = parse(s.borderTopColor)
    const borderVisible = parseFloat(s.borderTopWidth) >= 1 && s.borderTopStyle !== 'none' && border && border.a > 0
    const fillRatio = fill && fill.a > 0 ? ratioOf(over(fill, surround), surround) : 1
    const borderRatio = borderVisible ? ratioOf(over(border, surround), surround) : 1
    if (Math.max(fillRatio, borderRatio) >= 3) continue
    failures.push({
      element: el.tagName.toLowerCase() + (el.getAttribute('role') ? '[role=' + el.getAttribute('role') + ']' : '') + ' "' + (el.getAttribute('aria-label') || el.id || el.name || el.type || '').slice(0, 24) + '"',
      ratio: Math.round(Math.max(fillRatio, borderRatio) * 100) / 100, border: hex(over(border || { r: 0, g: 0, b: 0, a: 0 }, surround)), around: hex(surround),
    })
  }
  return failures
`)
