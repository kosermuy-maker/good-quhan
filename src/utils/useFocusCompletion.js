import { useEffect, useState } from 'react'
import { focusDeadline } from './focusTimer.js'
import { FOCUS_MODES } from '../data/presets.js'

const retryDelay = 3_000

// A countdown is a deadline in the journal. This timeout only asks the journal
// to settle it; the stored session ID and server revision decide who settles.
export function useFocusCompletion(session, now, dispatch, onFinish) {
  const id = session?.id
  const modeId = session?.modeId
  const deadline = focusDeadline(session)
  const [saving, setSaving] = useState(null)
  useEffect(() => {
    if (!id || deadline === null) return

    let disposed = false
    let pending = false
    let timer
    const queue = (delay) => {
      clearTimeout(timer)
      timer = setTimeout(check, delay)
    }
    async function check() {
      if (disposed || pending) return
      const remaining = deadline - now()
      if (remaining > 0) return queue(remaining)

      pending = true
      // Reuse the same receipt key if the write succeeded but the reply was lost.
      setSaving({ id, status: navigator.onLine ? 'saving' : 'offline' })
      let result
      try {
        result = await dispatch({ type: 'finishFocus', id }, 'focus:' + id)
      } catch {
        result = { error: true }
      } finally {
        pending = false
      }
      if (disposed) return

      if (result?.demo || Number.isFinite(result?.delta)) {
        const minutes = FOCUS_MODES.find(mode => mode.id === modeId)?.minutes
        onFinish({ minutes, delta: result.delta, demo: result.demo })
        return
      }
      if (result?.status === 401) return
      const current = result?.state?.focusSession
      if (result?.state && (current?.id !== id || current.endsAt !== deadline)) return

      // A transient network error or an early request can leave the journal
      // unchanged. Keep the countdown eligible until a write actually wins.
      if (result?.error) {
        setSaving({ id, status: result.status === 0 || !navigator.onLine ? 'offline' : 'retry' })
      }
      queue(retryDelay)
    }
    const wake = () => {
      if (document.hidden) return
      queue(Math.max(0, deadline - now()))
    }

    queue(Math.max(0, deadline - now()))
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    window.addEventListener('pageshow', wake)
    window.addEventListener('focus', wake)
    return () => {
      disposed = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
      window.removeEventListener('pageshow', wake)
      window.removeEventListener('focus', wake)
    }
  }, [id, modeId, deadline, now, dispatch, onFinish])
  return deadline !== null && saving?.id === id ? saving.status : null
}
