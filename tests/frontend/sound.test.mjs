// Run with: cd frontend && npm test   (Node's built-in runner — no extra dependencies)
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'

// sound.js keeps one AudioContext at module level, so each test imports its own
// fresh copy of the module (the ?query makes Node treat it as a new module).
let importCount = 0
const loadSound = () => import(`../../frontend/src/utils/sound.js?case=${importCount++}`)

function installFakeAudio({ state = 'running', failOn = null } = {}) {
  const log = { oscillators: [], peaks: [], resumed: 0, contexts: 0 }
  class FakeAudioContext {
    constructor() {
      log.contexts += 1
      this.currentTime = 10
      this.state = state
      this.destination = {}
    }
    createOscillator() {
      if (failOn === 'oscillator') throw new Error('audio device unavailable')
      const osc = {
        frequency: { setValueAtTime: (freq) => (osc.freq = freq) },
        connect() {},
        start: (t) => (osc.startedAt = t),
        stop: (t) => (osc.stoppedAt = t),
      }
      log.oscillators.push(osc)
      return osc
    }
    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime: (value) => log.peaks.push(value) },
        connect() {},
      }
    }
    resume() {
      log.resumed += 1
      return Promise.resolve()
    }
  }
  globalThis.window = { AudioContext: FakeAudioContext }
  return log
}

afterEach(() => {
  delete globalThis.window
})

test('does nothing, and does not throw, outside a browser', async () => {
  const { playSound } = await loadSound()
  assert.doesNotThrow(() => playSound('win'))
})

test('does nothing, and does not throw, when the browser has no Web Audio', async () => {
  globalThis.window = {}
  const { playSound } = await loadSound()
  assert.doesNotThrow(() => playSound('win'))
})

test('plays one oscillator per note, in tune and in order', async () => {
  const log = installFakeAudio()
  const { playSound } = await loadSound()
  playSound('win')

  assert.deepEqual(log.oscillators.map((o) => o.freq), [523.25, 659.25, 783.99, 1046.5])
  const starts = log.oscillators.map((o) => o.startedAt)
  assert.deepEqual(starts, [...starts].sort((a, b) => a - b))
  assert.equal(new Set(starts).size, starts.length, 'notes should not all start at once')
  for (const osc of log.oscillators) assert.ok(osc.stoppedAt > osc.startedAt)
})

test('delaySeconds shifts the whole sound later', async () => {
  const log = installFakeAudio()
  const { playSound } = await loadSound()
  playSound('achievement', 0.6)
  assert.ok(Math.abs(log.oscillators[0].startedAt - 10.6) < 1e-9)
})

test('an unknown sound name is ignored', async () => {
  const log = installFakeAudio()
  const { playSound } = await loadSound()
  playSound('definitely-not-a-sound')
  assert.equal(log.oscillators.length, 0)
})

test('never throws even if the audio API does — sound must not break a game', async () => {
  installFakeAudio({ failOn: 'oscillator' })
  const { playSound } = await loadSound()
  assert.doesNotThrow(() => playSound('win'))
})

test('wakes a suspended audio context (browsers start them suspended)', async () => {
  const log = installFakeAudio({ state: 'suspended' })
  const { playSound } = await loadSound()
  playSound('move')
  assert.equal(log.resumed, 1)
})

test('reuses one AudioContext for every sound (browsers cap how many may exist)', async () => {
  const log = installFakeAudio()
  const { playSound } = await loadSound()
  playSound('move')
  playSound('win')
  playSound('loss')
  assert.equal(log.contexts, 1)
})

test('every named sound plays, and none is loud', async () => {
  const { SOUND_NAMES } = await loadSound()
  assert.deepEqual([...SOUND_NAMES].sort(), ['achievement', 'draw', 'loss', 'move', 'win'])
  for (const name of SOUND_NAMES) {
    const log = installFakeAudio()
    // A fresh module per sound: the module caches its AudioContext, so reusing
    // one would keep playing into the *previous* iteration's fake device.
    const { playSound } = await loadSound()
    playSound(name)
    assert.ok(log.oscillators.length >= 1, `${name} should play at least one note`)
    for (const osc of log.oscillators) assert.ok(Number.isFinite(osc.freq) && osc.freq > 0)
    assert.ok(Math.max(...log.peaks) <= 0.1, `${name} peaks above the volume cap`)
  }
})
