export const STUDY_ZONE = 'Asia/Shanghai'
const studyHour = new Intl.DateTimeFormat('en-GB', {
  timeZone: STUDY_ZONE, hour: '2-digit', hourCycle: 'h23',
})

export function studyPhase(date = new Date()) {
  const hour = Number(studyHour.format(date))
  if (hour < 6 || hour >= 20) return 'night'
  return hour < 18 ? 'day' : 'dusk'
}
