import { useEffect, useState } from 'react'

const empty = { active: false, waving: false, cup: null }

export function useVisitSignals(requestVisit, enabled) {
  const [signals, setSignals] = useState(empty)
  useEffect(() => {
    if (!enabled) return
    let live = true
    let pending = false
    let timing
    let expires
    function updateSignals() {
      clearTimeout(expires)
      if (!timing) return
      const now = timing.serverTime + performance.now() - timing.receivedAt
      const { activeUntil, waveUntil, cup } = timing
      setSignals({ active: activeUntil > now, waving: waveUntil > now, cup: cup?.expiresAt > now ? cup : null })
      const next = Math.min(...[activeUntil, waveUntil, cup?.expiresAt].filter((time) => time > now))
      if (Number.isFinite(next)) expires = setTimeout(updateSignals, Math.ceil(next - now))
    }
    async function refresh() {
      if (document.hidden || pending) return
      pending = true
      const response = await requestVisit()
      pending = false
      if (!live || response.error) return
      timing = { ...response, receivedAt: performance.now() }
      updateSignals()
    }
    void refresh()
    const timer = setInterval(refresh, 2500)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      live = false
      clearInterval(timer)
      clearTimeout(expires)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [requestVisit, enabled])
  return signals
}
