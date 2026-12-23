import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen } from 'lucide-react'
import App from '../App'
import { DEVICE_KEY, readInvitation, studyRequest } from '../utils/sharedApi'
import StudyAdmin from './StudyAdmin'
import { Wall } from './wallContext'
import { useVisitSignals } from '../utils/useVisitSignals'

function readDevice() {
  try {
    return localStorage.getItem(DEVICE_KEY)
  } catch {
    return null
  }
}

function StudySession({ login, onEnd }) {
  const [snapshot, setSnapshot] = useState(login)
  const [notebookVisible, setNotebookVisible] = useState(false)
  const { role, session } = login

  const clockOffset = useRef(login.clockOffset ?? 0)
  const focusNow = useCallback(() => Date.now() + clockOffset.current, [])

  const accept = useCallback((data) => {
    if (data.status === 401) onEnd(data.error)
    if (Number.isFinite(data.serverTime) && data.state) clockOffset.current = data.serverTime - Date.now()
    if (Number.isInteger(data.revision)) {
      setSnapshot((current) => data.revision >= current.revision ? { ...current, ...data } : current)
    }
  }, [onEnd])

  const dispatch = useCallback(async (action, requestId = crypto.randomUUID()) => {
    const options = { session, body: { action, requestId } }
    const route=action.type==='winterLetter'?'/winter':'/action?focus=2'
    let data = await studyRequest(route, options)
    // A lost response can be retried with the same identity without applying the action again.
    if (data.status === 0) data = await studyRequest(route, options)
    accept(data)
    return data
  }, [session, accept])

  const lock = useCallback(() => {
    onEnd('')
    void studyRequest('/lock', { session, method: 'POST' })
  }, [session, onEnd])

  const loadOlderNotes = useCallback(async (before) => {
    const data = await studyRequest(`/notes?before=${before}`, { session })
    accept(data)
    return data
  }, [session, accept])

  const requestVisit = useCallback(async (body, keepalive = false) => {
    const data = await studyRequest('/visit', { session, body, keepalive })
    if (!keepalive) accept(data)
    return data
  }, [session, accept])
  const requestGreenhouse = useCallback(async (body) => {
    const data = await studyRequest('/greenhouse', { session, body })
    accept(data)
    return data
  }, [session, accept])
  const visitSignals = useVisitSignals(requestVisit, role === 'owner')

  useEffect(() => {
    let active = true
    let pending = false
    async function refresh() {
      if (document.hidden || pending) return
      pending = true
      const data = await studyRequest('/study?focus=2', { session })
      pending = false
      if (active) accept(data)
    }
    if (notebookVisible) void refresh()
    const timer = setInterval(refresh, notebookVisible ? 2500 : 8000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', refresh)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refresh)
    }
  }, [session, accept, notebookVisible])

  const winterMedia=useCallback(()=>studyRequest('/winter',{session}),[session])
  return <Wall.Provider value={{ cards: snapshot.memories ?? [], pending: snapshot.pendingLetters ?? [], revision: snapshot.revision, dispatch, winterMedia }}>
    {role === 'admin' ? <StudyAdmin snapshot={snapshot} dispatch={dispatch} onLock={lock} timeZone={login.timeZone}
      loadOlderNotes={loadOlderNotes} onNotebookView={setNotebookVisible} requestVisit={requestVisit}
      requestGreenhouse={requestGreenhouse} />
    : <App state={snapshot.state} dispatch={dispatch} gifts={snapshot.gifts} onLock={lock} timeZone={login.timeZone}
      notes={snapshot.notes} notesReadThrough={snapshot.notesReadThrough} unreadNotes={snapshot.unreadNotes}
      hasOlderNotes={snapshot.hasOlderNotes} loadOlderNotes={loadOlderNotes} onNotebookView={setNotebookVisible}
      tomorrowGoal={snapshot.tomorrowGoal} lampPaper={snapshot.lampPaper} visitSignals={visitSignals}
      requestGreenhouse={requestGreenhouse} focusNow={focusNow} />}
  </Wall.Provider>
}

export default function SharedStudy({ initialInvitation }) {
  const [invitation, setInvitation] = useState(initialInvitation)
  const [device, setDevice] = useState(readDevice)
  const [login, setLogin] = useState(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const acceptInvitation = () => {
      const next = readInvitation()
      if (next) {
        setInvitation(next)
        setNotice('')
      }
    }
    window.addEventListener('hashchange', acceptInvitation)
    return () => window.removeEventListener('hashchange', acceptInvitation)
  }, [])

  const end = useCallback((message) => {
    setLogin(null)
    setNotice(message)
  }, [])

  async function unlock(event) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const code = String(new FormData(form).get('code')).trim()
    setBusy(true)
    const result = await studyRequest('/unlock?focus=2', { body: { code, ...(invitation ? { invitation } : { device }) } })
    setBusy(false)
    if (result.error) {
      setNotice(result.error)
      return
    }
    try {
      localStorage.setItem(DEVICE_KEY, result.device)
    } catch {
      setNotice('浏览器无法保存绑定。请允许此站点保存数据后再试。')
      void studyRequest('/lock', { session: result.session, method: 'POST' })
      return
    }
    setDevice(result.device)
    setInvitation(null)
    setNotice('')
    form.reset()
    // Keep the unlock token only in memory. The saved browser credential always needs an entry code.
    const { device: _device, ...session } = result
    setLogin({ ...session, clockOffset: Number.isFinite(result.serverTime) ? result.serverTime - Date.now() : 0 })
  }

  if (login) return <StudySession login={login} onEnd={end} />

  return (
    <main className="moon-gate room-fallback grid min-h-dvh place-items-center px-4 py-8">
      <section className="w-full max-w-sm space-y-5 rounded-3xl border border-[#DFCEB8] bg-[#FAF8F5] p-6 text-center shadow-2xl sm:p-8">
        <BookOpen className="mx-auto size-8 text-[#9C7A54]" aria-hidden="true" />
        <h1 className="font-serif-cn text-2xl font-semibold text-[#30241F]">月光小屋</h1>
        <p className="text-sm tracking-widest text-[#805838]">属于我们的世界</p>
        {invitation || device ? (
          <form className="space-y-4" onSubmit={unlock}>
            <p className="text-sm text-[#665951]">{invitation ? '输入你的入口码，绑定此浏览器。' : '输入入口码，打开你的书房。'}</p>
            <label className="block space-y-2 text-sm">入口码
              <input className="w-full rounded-xl border border-[#DFCEB8] bg-white px-4 py-3 text-center"
                type="password" name="code" inputMode="numeric" autoComplete="off" required maxLength={4} />
            </label>
            <button className="w-full rounded-xl bg-[#40332D] px-4 py-3 text-white disabled:opacity-50" disabled={busy}>
              {invitation ? '绑定并进入' : '进入'}
            </button>
            {invitation && device && <button type="button" disabled={busy} className="text-sm underline"
              onClick={() => { setInvitation(null); setNotice('') }}>使用当前绑定</button>}
          </form>
        ) : <p className="text-sm text-[#665951]">请用你的私人邀请链接打开此页面。</p>}
        {notice && <p role="alert" className="text-sm text-[#843E3B]">{notice}</p>}
      </section>
    </main>
  )
}
