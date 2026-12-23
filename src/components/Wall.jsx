import { useContext, useState } from 'react'
import { Wall } from './wallContext'

export function Pin({ id }) {
  const { cards, revision, dispatch } = useContext(Wall)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const card = cards.find(c => c.id === id)
  async function toggle() {
    setBusy(true)
    const result = await dispatch({ type: 'wall', revision, id, pin: !card })
    setBusy(false)
    setError(result.error || '')
  }
  return <>
    <button type="button" disabled={busy} onClick={toggle}
      className="ml-3 rounded-full bg-[#f3dfbd] px-3 py-2 text-xs text-[#693b26]">
      {busy ? '同步中…' : card ? '取下回忆 · ' + card.slot : '钉到双人回忆墙 · ' + cards.length + '/8'}
    </button>
    {error && <span role="alert" className="block text-sm">{error}</span>}
  </>
}
