export const STUDY_ZONE = 'Asia/Shanghai'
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
