import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// `vite preview` serves the production build. Give it the SAME security headers Vercel will send
// (they live in vercel.json), so the browser tests exercise the real Content-Security-Policy —
// a CSP mistake otherwise only shows up after deploying. The one change: the locally running API
// is allowed too, since in production connect-src names the hosted API instead.
function previewHeaders() {
  const config = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'))
  const rule = config.headers.find((entry) => entry.source === '/(.*)')
  return Object.fromEntries(
    rule.headers.map(({ key, value }) => [
      key,
      key === 'Content-Security-Policy'
        ? value.replace("connect-src 'self'", "connect-src 'self' http://localhost:8000 http://127.0.0.1:8000")
        : value,
    ]),
  )
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  preview: { headers: previewHeaders() },
  build: {
    // Vite inlines files under 4 KB into the CSS as data: URIs — which is exactly what the Content-Security-Policy
    // (font-src 'self') forbids, and some of the small language-subset fonts qualify. Always ship fonts as real files.
    assetsInlineLimit: (filePath) => (/\.(woff2?|ttf|otf)$/i.test(filePath) ? false : undefined),
  },
  // Component tests (Vitest + Testing Library, in a simulated browser). The
  // dependency-free utility tests live in ../tests/frontend and run with Node's own runner.
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.js'],
    include: ['tests/**/*.test.{js,jsx}'],
    css: false,
  },
})
