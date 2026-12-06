import { useEffect } from 'react'

const retryDelay = 3_000

// A countdown is a deadline in the journal. This timeout only asks the journal
// to settle it; the stored session ID and server revision decide who settles.
export function useFocusCompletion(id, deadline, now, dispatch, onFinish) {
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
      const result = await dispatch({ type: 'finishFocus', id })
      pending = false
      if (disposed) return

      if (result?.demo || Number.isFinite(result?.delta)) {
        onFinish(result)
        return
      }
      if (result?.status === 401) return
      const current = result?.state?.focusSession
      if (result?.state && (current?.id !== id || current.endsAt !== deadline)) return

      // A transient network error or an early request can leave the journal
      // unchanged. Keep the countdown eligible until a write actually wins.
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
  }, [id, deadline, now, dispatch, onFinish])
}
