import { useEffect, useRef, useState } from 'react'
import { BookOpen, LampDesk, PenLine, X } from 'lucide-react'
import { NOTE_LENGTH } from '../utils/notes'
import './StudyNotes.css'

export default function StudyNotes({ role, notes, readThrough, hasOlderNotes, loadOlderNotes, dispatch, timeZone }) {
  const [draft, setDraft] = useState('')
  const [atLamp, setAtLamp] = useState(false)
  const [replyTo, setReplyTo] = useState(null)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [older, setOlder] = useState([])
  const [more, setMore] = useState(null)
  const [loading, setLoading] = useState(false)
  const [readError, setReadError] = useState('')
  const [readAttempt, setReadAttempt] = useState(0)
  const retry = useRef(null)
  const textarea = useRef(null)
  const body = draft.trim()
  const length = [...body].length
  const firstUnread = notes.find((note) => note.author !== role && note.sequence > readThrough)?.id
  const pages = [...new Map([...older, ...notes].map((note) => [note.id, note])).values()]
    .sort((a, b) => b.sequence - a.sequence)
  const formatter = new Intl.DateTimeFormat('zh-CN', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  })

  useEffect(() => {
    if (!firstUnread) return
    let active = true
    async function read() {
      if (document.hidden) return
      const result = await dispatch({ type: 'readNotes', id: firstUnread })
      if (active) setReadError(result.error || '')
    }
    void read()
    document.addEventListener('visibilitychange', read)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', read)
    }
  }, [firstUnread, readAttempt, dispatch])

  async function send(event) {
    event.preventDefault()
    if (!length || length > NOTE_LENGTH || busy) return
    const action = { type: 'sendNote', body, atLamp, replyTo: replyTo?.id ?? null }
    const key = JSON.stringify(action)
    const requestId = retry.current?.key === key ? retry.current.requestId : crypto.randomUUID()
    retry.current = { key, requestId }
    setBusy(true)
    const result = await dispatch(action, requestId)
    setBusy(false)
    setFeedback(result.error || '已写进笔记本。')
    if (!result.error) {
      retry.current = null
      setDraft('')
      setAtLamp(false)
      setReplyTo(null)
    }
  }

  async function nextPage() {
    if (loading || !pages.length) return
    setLoading(true)
    const result = await loadOlderNotes(pages.at(-1).sequence)
    setLoading(false)
    if (result.error) {
      setFeedback(result.error)
      return
    }
    setFeedback('')
    setOlder((current) => [...current, ...result.notes])
    setMore(result.hasOlderNotes)
  }

  return (
    <section className="study-notebook" aria-labelledby="notebook-title">
      <header className="study-notebook__header">
        <BookOpen className="size-5" aria-hidden="true" />
        <h2 id="notebook-title" className="font-serif-cn text-xl font-semibold">双人笔记本</h2>
      </header>
      <div className="study-notebook__paper">
        <form className="space-y-3" onSubmit={send}>
          {replyTo && <div className="flex items-center justify-between gap-3 rounded-lg bg-[#F2E1CB] px-3 py-2 text-sm">
            <p className="min-w-0 truncate">回复 · {replyTo.body}</p>
            <button type="button" aria-label="取消回复" disabled={busy} onClick={() => setReplyTo(null)}><X className="size-4" /></button>
          </div>}
          <label className="block text-sm font-medium">写一页
            <textarea ref={textarea} className="study-notebook__draft" rows={3} maxLength={NOTE_LENGTH * 2} value={draft}
              onChange={(event) => setDraft(event.target.value)} placeholder="把今天想说的话写在这里……"
              disabled={busy} aria-describedby="notes-length" />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            {role === 'admin' && <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={atLamp} disabled={busy} onChange={(event) => setAtLamp(event.target.checked)} />
              放在台灯下
            </label>}
            <span id="notes-length" className="text-xs text-[#755B4E]">{length} / {NOTE_LENGTH} 字</span>
            <button type="submit" disabled={busy || !length || length > NOTE_LENGTH}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-[#5B4033] px-3 py-2 text-sm text-[#FFF8EA] disabled:opacity-50">
              <PenLine className="size-4" aria-hidden="true" />{busy ? '正在保存' : '留下这页'}
            </button>
          </div>
        </form>
        {feedback && <p role="status" className="mt-3 text-sm text-[#843E3B]">{feedback}</p>}
        {firstUnread && readError && <p role="status" className="mt-3 text-sm text-[#843E3B]">
          {readError} <button type="button" className="underline" onClick={() => setReadAttempt((value) => value + 1)}>重试标为已读</button>
        </p>}
        <ol className="mt-4 divide-y divide-[#DBC7AF] border-t border-[#DBC7AF]">
          {pages.map((note) => (
            <li key={note.id} className="space-y-2 py-3">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#755B4E]">
                <strong className="text-[#51362B]">{note.author === role ? '我' : role === 'owner' ? '他' : '她'}</strong>
                <time dateTime={new Date(note.sentAt).toISOString()}>{formatter.format(note.sentAt)}</time>
                {!!note.atLamp && <span className="inline-flex items-center gap-1"><LampDesk className="size-3" aria-hidden="true" /> 台灯下</span>}
              </div>
              {note.replyExcerpt && <blockquote className="border-l-2 border-[#C49D73] pl-2 text-xs wrap-anywhere text-[#755B4E]">回复 · {note.replyExcerpt}</blockquote>}
              <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed">{note.body}</p>
              <button type="button" disabled={busy} className="text-sm text-[#805139] underline-offset-4 hover:underline"
                onClick={() => { setReplyTo(note); textarea.current?.focus() }}>回复这页</button>
            </li>
          ))}
        </ol>
        {!pages.length && <p className="pt-3 text-sm text-[#755B4E]">还没有留言。</p>}
        {(more ?? hasOlderNotes) && <button type="button" className="mt-3 text-sm underline underline-offset-4"
          disabled={loading} onClick={nextPage}>{loading ? '正在翻页' : '往前翻一页'}</button>}
      </div>
    </section>
  )
}
