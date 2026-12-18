/** Short Web Audio notification chimes (no external audio assets required). */

export function playNewTicketChime() {
  playTones([
    { frequency: 880, delay: 0, duration: 0.16, peak: 0.25 },
    { frequency: 1320, delay: 0.18, duration: 0.16, peak: 0.25 },
  ])
}

export function playRejectAlertChime() {
  playTones([
    { frequency: 740, delay: 0, duration: 0.14, peak: 0.28 },
    { frequency: 587, delay: 0.16, duration: 0.14, peak: 0.28 },
    { frequency: 440, delay: 0.32, duration: 0.22, peak: 0.3 },
  ])
}

function playTones(tones: Array<{ frequency: number; delay: number; duration: number; peak: number }>) {
  try {
    if (typeof AudioContext === 'undefined') return
    const context = new AudioContext()
    for (const tone of tones) {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.frequency.value = tone.frequency
      gain.gain.setValueAtTime(0.0001, context.currentTime + tone.delay)
      gain.gain.exponentialRampToValueAtTime(tone.peak, context.currentTime + tone.delay + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + tone.delay + tone.duration)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(context.currentTime + tone.delay)
      oscillator.stop(context.currentTime + tone.delay + tone.duration + 0.02)
    }
    setTimeout(() => void context.close(), 1000)
  } catch {
    // Audio may be blocked until the user interacts with the page.
  }
}
