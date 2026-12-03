import { useCallback, useEffect, useRef, useState } from 'react'
import { applyJournalAction, createStarterJournal } from './journal.js'
import { getInitialState, loadState, saveState, STORAGE_KEY } from './storage.js'

export function useJournal(hasSeenEntrance) {
  const [state, setState] = useState(() => loadState(undefined, () =>
    hasSeenEntrance()
      ? { ...getInitialState(), welcomeCouponStatus: 'previous-visit' }
      : createStarterJournal()
  ))
  const latest = useRef(state)

  useEffect(() => {
    const sync = (event) => {
      if (event.key !== STORAGE_KEY && event.key !== null) return
      latest.current = loadState()
      setState(latest.current)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  const dispatch = useCallback(async (action) => {
    const commit = () => {
      const previous = loadState(latest.current)
      const result = applyJournalAction(previous, action)
      if (result?.state && !saveState(result.state)) {
        return { error: '浏览器暂时无法保存记录，请检查此网站的存储空间。' }
      }
      latest.current = result?.state ?? previous
      setState(latest.current)
      return result
    }

    // Serialize read, calculation and write across tabs on the same origin.
    return navigator.locks ? navigator.locks.request(STORAGE_KEY, commit) : commit()
  }, [])

  return [state, dispatch]
}
