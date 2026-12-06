export async function startRain() {
  const Audio = window.AudioContext || window.webkitAudioContext
  if (!Audio) throw new Error('Audio unavailable')
  const context = new Audio()
  try {
    await context.resume()
    const buffer = context.createBuffer(1, context.sampleRate * 5, context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) {
      const edge = Math.min(1, i / 128, (samples.length - 1 - i) / 128)
      samples[i] = (Math.random() * 2 - 1) * edge
    }
    const rain = context.createBufferSource()
    rain.buffer = buffer
    rain.loop = true
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 1250
    const volume = context.createGain()
    volume.gain.value = .10
    rain.connect(filter).connect(volume).connect(context.destination)
    rain.start()
    return () => { rain.stop(); void context.close() }
  } catch (error) {
    await context.close()
    throw error
  }
}
