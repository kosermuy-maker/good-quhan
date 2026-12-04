import { useRef, useState } from 'react'

export default function TomorrowGoal({ goal, dispatch }) {
  const [draft, setDraft] = useState(null)
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const retry = useRef(null)
  const body = draft ?? goal?.body ?? ''
  const valid = [...body].length <= 300

  async function save(event) {
    event.preventDefault()
    if (saving || !valid) return
    if (retry.current?.body !== body) retry.current = { body, id: crypto.randomUUID() }
    setSaving(true)
    const result = await dispatch({ type: 'saveGoal', body }, retry.current.id)
    if (!result.error) {
      retry.current = null
      setDraft(null)
    }
    setNotice(result.error || (body.trim() ? '目标已保存。' : '目标已清除。'))
    setSaving(false)
  }

  return (
    <form onSubmit={save} className="mb-4 space-y-2 rounded-2xl border border-[#E7D8CC] bg-white/80 p-4">
      <label htmlFor="tomorrow-goal" className="block text-sm font-semibold text-[#49332A]">明天的目标</label>
      {goal?.date && <p className="text-xs text-[#71645D]">已保存到 {goal.date}（北京时间）</p>}
      <textarea id="tomorrow-goal" rows={2} placeholder="比如：明天早起就干活" value={body} disabled={saving}
        onChange={(event) => setDraft(event.target.value)}
        className="w-full rounded-xl border border-[#E7D8CC] px-3 py-2 text-sm" />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-[#71645D]">仅自己可见 · {[...body].length}/300</span>
        <button type="submit" disabled={!valid || saving || (draft === null && !goal?.body)}
          className="rounded-lg bg-[#40332D] px-3 py-2 text-xs text-white disabled:opacity-50">保存目标</button>
      </div>
      {notice && <p role="status" className="text-xs text-[#71645D]">{notice}</p>}
    </form>
  )
}
