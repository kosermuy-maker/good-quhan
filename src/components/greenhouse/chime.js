// A small synth bell: no network audio, and only starts in a click handler.
export async function playWindChime() {
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext
  if (!Audio) throw new Error('Web Audio unavailable')
  const audio = new Audio()
  const stop = () => { if (audio.state !== 'closed') void audio.close().catch(() => {}) }
  try {
    await audio.resume()
    if (audio.state !== 'running') throw new Error('Audio could not start')
    const start = audio.currentTime + .015
    ;[783.99, 1046.5, 1318.51].forEach((frequency, index) => {
      const time = start + index * .21
      const tone = audio.createOscillator()
      const volume = audio.createGain()
      tone.type = 'sine'
      tone.frequency.setValueAtTime(frequency, time)
      volume.gain.setValueAtTime(.0001, time)
      volume.gain.exponentialRampToValueAtTime(.08 - index * .014, time + .022)
      volume.gain.exponentialRampToValueAtTime(.0001, time + 1.12)
      tone.connect(volume).connect(audio.destination)
      if (index === 2) tone.onended = stop
      tone.start(time)
      tone.stop(time + 1.13)
    })
    return stop
  } catch (error) {
    stop()
    throw error
  }
}
