export const STUDY_ZONE = 'Asia/Shanghai'

export function sunlight(ms, preview = 'auto') {
  if (preview !== 'auto') return { day: 1, dusk: .36, night: 0 }[preview]
  const h = (ms / 3600000 + 8) % 24
  const smooth = x => (1 - Math.cos(Math.PI * Math.max(0, Math.min(x, 1)))) / 2
  return smooth((h - 5) / 3) * smooth((20 - h) / 4)
}

export function seasonalSky(kind, ms) {
  const month = new Date(ms + 28800000).getUTCMonth()
  return kind === 'snow' && month > 1 && month < 11 ? (month < 5 ? 'mist' : 'rain') : kind
}
const studyHour = new Intl.DateTimeFormat('en-GB', {
  timeZone: STUDY_ZONE, hour: '2-digit', hourCycle: 'h23',
})

export function studyPhase(date = new Date()) {
  const hour = Number(studyHour.format(date))
  if (hour < 6 || hour >= 20) return 'night'
  return hour < 18 ? 'day' : 'dusk'
}

// Week zero starts on a Beijing Monday. The integer also gives the bookmark rotation.
const firstMonday = Date.UTC(1970, 0, 5)
const weekMs = 7 * 24 * 60 * 60 * 1000

export function studyWeek(date = new Date()) {
  return Math.floor((date.getTime() + 8 * 60 * 60 * 1000 - firstMonday) / weekMs)
}
