import { useEffect, useRef, useState } from 'react'
import { Mail } from 'lucide-react'
import { NOTE_LENGTH } from '../utils/notes'

function NoteList({ notes, timeZone }) {
  if (!notes.length) return <p className="text-sm text-[#71645D]">还没有留言。</p>
  const formatter = new Intl.DateTimeFormat('zh-CN', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  })
  return (
    <ol className="divide-y divide-[#E9DFD5]">
      {notes.map((note) => (
        <li key={note.id} className="space-y-2 py-3">
          <time dateTime={new Date(note.sentAt).toISOString()} className="text-xs text-[#71645D]">{formatter.format(note.sentAt)}</time>
          {!!note.atLamp && <span className="ml-2 text-xs text-[#80533B]">台灯下</span>}
          <p className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed text-[#30241F]">{note.body}</p>
        </li>
      ))}
    </ol>
  )
}

export function StudyNotesInbox({ notes, readThrough, dispatch, timeZone }) {
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const latest = notes[0]
  const unreadId = latest && latest.sequence > readThrough ? latest.id : null

  useEffect(() => {
    if (!unreadId) return
    let active = true
    dispatch({ type: 'readNotes', id: unreadId }).then((result) => {
      if (active) setError(result.error || '')
    })
    return () => { active = false }
  }, [unreadId, attempt, dispatch])

  return (
    <section className="rounded-2xl border border-[#E7D8CC] bg-white/80 p-5">
      <h2 className="mb-4 flex items-center gap-2 font-serif-cn text-lg font-semibold">
        <Mail className="size-4 text-[#9C6B50]" aria-hidden="true" />书房留言
      </h2>
      {unreadId && error && <p role="status" className="mb-3 text-sm text-[#843E3B]">
        {error} <button type="button" className="underline" onClick={() => setAttempt((value) => value + 1)}>重试标为已读</button>
      </p>}
      <NoteList notes={notes} timeZone={timeZone} />
    </section>
  )
}

export function StudyNotesComposer({ notes, dispatch, timeZone }) {
  const [draft, setDraft] = useState('')
  const [atLamp, setAtLamp] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const retry = useRef(null)
  const body = draft.trim()
  const length = [...body].length

  async function send(event) {
    event.preventDefault()
    if (!length || length > NOTE_LENGTH || busy) return
    const requestId = retry.current?.body === body && retry.current.atLamp === atLamp ? retry.current.requestId : crypto.randomUUID()
    retry.current = { body, atLamp, requestId }
    setBusy(true)
    const result = await dispatch({ type: 'sendNote', body, atLamp }, requestId)
    setBusy(false)
    setFeedback(result.error || '留言已发送。')
    if (!result.error) {
      retry.current = null
      setDraft('')
      setAtLamp(false)
    }
  }

  return (
    <section className="space-y-5 rounded-2xl border border-[#E7D8CC] bg-white/80 p-5">
      <h2 className="font-serif-cn text-lg font-semibold">书房留言</h2>
      <form className="space-y-3" onSubmit={send}>
        <label className="block text-sm">留言内容
          <textarea className="mt-1 w-full rounded-xl border border-[#DFCEB8] bg-white px-3 py-2"
            rows={5} maxLength={NOTE_LENGTH * 2} value={draft} onChange={(event) => setDraft(event.target.value)}
            disabled={busy} aria-describedby="notes-length" />
        </label>
        <p id="notes-length" className={`text-xs ${length > NOTE_LENGTH ? 'text-[#843E3B]' : 'text-[#71645D]'}`}>
          {length} / {NOTE_LENGTH} 字
        </p>
        <label className="block text-sm">留言位置
          <select value={atLamp ? 'lamp' : 'normal'} disabled={busy} onChange={(event) => setAtLamp(event.target.value === 'lamp')}
            className="mt-1 block w-full rounded-xl border border-[#DFCEB8] bg-white px-3 py-2">
            <option value="normal">普通留言</option>
            <option value="lamp">放在台灯下</option>
          </select>
        </label>
        <button type="submit" disabled={busy || !length || length > NOTE_LENGTH}
          className="rounded-xl bg-[#40332D] px-4 py-2.5 text-sm text-white disabled:opacity-50">
          {busy ? '正在发送' : '发送留言'}
        </button>
        {feedback && <p role="status" className="text-sm text-[#843E3B]">{feedback}</p>}
      </form>
      <h3 className="font-serif-cn font-semibold">最近留言</h3>
      <NoteList notes={notes} timeZone={timeZone} />
    </section>
  )
}
