// Runs before the first paint: put the saved theme on <html> NOW, so there's no flash of the
// wrong one while the app loads. Keep in sync with src/context/ThemeContext.jsx (same key; dark is the default).
// This is its own file (not inline in index.html) so the Content-Security-Policy can say script-src 'self'.
;(function () {
  var theme = 'dark'
  try {
    var saved = localStorage.getItem('intelliplay-theme')
    if (saved === 'light' || saved === 'dark') theme = saved
  } catch {
    // storage blocked: fall back to the default
  }
  var root = document.documentElement
  root.classList.add(theme)
  root.style.colorScheme = theme
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'light' ? '#FAFAFC' : '#0B0F17')
})()
