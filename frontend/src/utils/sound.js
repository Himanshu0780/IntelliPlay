// Short tones synthesized with the Web Audio API — no audio files to ship
// or download. Each note: when it starts (seconds), how long it rings, the
// waveform, and its peak volume (kept low on purpose).
const note = (freq, at, length, type, volume) => ({ freq, at, length, type, volume })

const SOUNDS = {
  move: [note(520, 0, 0.07, 'triangle', 0.07)],
  win: [523.25, 659.25, 783.99, 1046.5].map((f, i) => note(f, i * 0.11, 0.18, 'triangle', 0.09)),
  loss: [392, 349.23, 293.66].map((f, i) => note(f, i * 0.16, 0.22, 'sine', 0.09)),
  draw: [440, 440].map((f, i) => note(f, i * 0.14, 0.16, 'sine', 0.08)),
  achievement: [880, 1174.66, 1318.51].map((f, i) => note(f, i * 0.09, 0.16, 'sine', 0.07)),
}

let audioContext = null

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const AudioContextClass = window.AudioContext || window.webkitAudioContext
  if (!AudioContextClass) return null
  if (!audioContext) audioContext = new AudioContextClass()
  // Browsers start contexts suspended until the page has had a user gesture.
  if (audioContext.state === 'suspended') audioContext.resume()?.catch?.(() => {})
  return audioContext
}

export function playSound(name, delaySeconds = 0) {
  try {
    const notes = SOUNDS[name]
    const audio = getAudioContext()
    if (!notes || !audio) return

    const start = audio.currentTime + delaySeconds
    for (const { freq, at, length, type, volume } of notes) {
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      const noteStart = start + at

      oscillator.type = type
      oscillator.frequency.setValueAtTime(freq, noteStart)
      // A quick fade in and out avoids the click you'd get from starting
      // and stopping a tone at full volume.
      gain.gain.setValueAtTime(0.0001, noteStart)
      gain.gain.exponentialRampToValueAtTime(volume, noteStart + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + length)

      oscillator.connect(gain)
      gain.connect(audio.destination)
      oscillator.start(noteStart)
      oscillator.stop(noteStart + length + 0.02)
    }
  } catch {
    // Sound is a nicety — a failure here must never get in the way of a game.
  }
}

export const SOUND_NAMES = Object.keys(SOUNDS)
