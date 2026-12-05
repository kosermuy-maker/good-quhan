import { useEffect, useState } from 'react'
import { VISIT_EFFECT_DURATION, VISIT_WAVE_DURATION } from './visits.js'

const pollInterval = 2500
const empty = { active: false, waving: false, cup: null, arrivalAt: null, reaction: null }

export function useVisitSignals(requestVisit, enabled) {
  const [signals, setSignals] = useState(empty)
  useEffect(() => {
    if (!enabled) return
    let live = true
    let generation = 0
    let pending = null
    let timing
    let previous
    let expires

    function updateSignals() {
      clearTimeout(expires)
      if (!timing) return
      const now = timing.serverTime + performance.now() - timing.receivedAt
      const { activeUntil, waveUntil, cup, arrivalAt, reaction } = timing
      const arrivalEnd = arrivalAt && arrivalAt + VISIT_EFFECT_DURATION
      const reactionEnd = reaction && reaction.sentAt + VISIT_EFFECT_DURATION
      setSignals({
        active: activeUntil > now, waving: waveUntil > now, cup: cup?.expiresAt > now ? cup : null,
        arrivalAt: arrivalEnd > now ? arrivalAt : null, reaction: reactionEnd > now ? reaction : null,
      })
      const next = Math.min(...[activeUntil, waveUntil, cup?.expiresAt, arrivalEnd, reactionEnd].filter((time) => time > now))
      if (Number.isFinite(next)) expires = setTimeout(updateSignals, Math.ceil(next - now))
    }

    async function refresh() {
      if (document.hidden || !navigator.onLine || pending === generation) return
      const epoch = generation
      pending = epoch
      const response = await requestVisit()
      if (pending === epoch) pending = null
      if (!live || epoch !== generation || document.hidden || !navigator.onLine) return
      if (response.error) {
        previous = undefined
        timing = undefined
        setSignals(empty)
        return
      }
      const acceptEffect = (sentAt, displayedAt) => sentAt &&
        (sentAt === displayedAt || (previous !== undefined && sentAt >= previous &&
          response.serverTime - previous < VISIT_EFFECT_DURATION))
      timing = {
        ...response, receivedAt: performance.now(),
        waveUntil: acceptEffect(response.waveUntil && response.waveUntil - VISIT_WAVE_DURATION, timing?.waveUntil && timing.waveUntil - VISIT_WAVE_DURATION)
          ? response.waveUntil : null,
        arrivalAt: acceptEffect(response.arrivalAt, timing?.arrivalAt) ? response.arrivalAt : null,
        reaction: acceptEffect(response.reaction?.sentAt, timing?.reaction?.sentAt) ? response.reaction : null,
      }
      previous = response.serverTime
      updateSignals()
    }

    function resetPresence() {
      generation++
      previous = undefined
      timing = undefined
      clearTimeout(expires)
      setSignals(empty)
      void refresh()
    }
    void refresh()
    const timer = setInterval(refresh, pollInterval)
    document.addEventListener('visibilitychange', resetPresence)
    window.addEventListener('online', resetPresence)
    window.addEventListener('offline', resetPresence)
    return () => {
      live = false
      clearInterval(timer)
      clearTimeout(expires)
      document.removeEventListener('visibilitychange', resetPresence)
      window.removeEventListener('online', resetPresence)
      window.removeEventListener('offline', resetPresence)
    }
  }, [requestVisit, enabled])
  return signals
}
