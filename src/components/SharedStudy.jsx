import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen } from 'lucide-react'
import App from '../App'
import { DEVICE_KEY, readInvitation, sharedApi, studyRequest } from '../utils/sharedApi'
import StudyAdmin from './StudyAdmin'
import { Wall } from './wallContext'
import { useVisitSignals } from '../utils/useVisitSignals'
import { allowLegacyIdentityFallback, cooldownSeconds, signInIdentity, unlockBody, validSignIn } from '../utils/studySignIn'

function readDevice() {
  try {
    return localStorage.getItem(DEVICE_KEY)
  } catch {
    return null
  }
}

function StudySession({ login, onEnd, onLock }) {
  const [snapshot, setSnapshot] = useState(login)
  const [notebookVisible, setNotebookVisible] = useState(false)
  const { role, session } = login

  const clockOffset = useRef(login.clockOffset ?? 0)
  const focusNow = useCallback(() => Date.now() + clockOffset.current, [])

  const accept = useCallback((data) => {
    if (data.status === 401 || data.authDenied) onEnd(data.error)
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

  const lock = useCallback(() => onLock(session), [onLock, session])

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
    if (body?.type === 'harvest' && !data.error) {
      accept(await studyRequest('/study?focus=2', { session }))
    }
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

  const winterMedia=useCallback(async()=>{
    const data=await studyRequest('/winter',{session});accept(data);return data
  },[session,accept])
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
  const [device, setDevice] = useState(null)
  const [identity, setIdentity] = useState(null)
  const [login, setLogin] = useState(null)
  const [notice, setNotice] = useState('')
  const [phase, setPhase] = useState('checking')
  const [probe, setProbe] = useState(0)
  const [lockedUntil, setLockedUntil] = useState(0)
  const [remaining, setRemaining] = useState(0)
  const [pendingLock, setPendingLock] = useState(null)
  const startup = useRef(null)
  const busy = phase === 'checking' || phase === 'unlocking' || phase === 'locking'
  const setCooldown = useCallback(result => {
    const seconds = cooldownSeconds(result)
    if (seconds) {
      setLockedUntil(Date.now() + seconds * 1000)
      setRemaining(seconds)
    }
  }, [])
  useEffect(() => {
    if (!lockedUntil) return
    const tick = () => setRemaining(Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000)))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [lockedUntil])
  const acceptLogin = useCallback((currentIdentity, result) => {
    if (!validSignIn(currentIdentity, result)) {
      setNotice('书房登录响应无效，请刷新后再试。')
      return false
    }
    if (currentIdentity.mode === 'invite') {
      try { localStorage.setItem(DEVICE_KEY, result.device) } catch {
        setNotice('浏览器无法保存绑定。请允许此站点保存数据后重试。')
        void studyRequest('/lock', { session: result.session, method: 'POST' })
        return false
      }
      setDevice(result.device)
    }
    setInvitation(null)
    setNotice('')
    const { device: _device, ...session } = result
    setLogin({ ...session, clockOffset: Number.isFinite(result.serverTime) ? result.serverTime - Date.now() : 0 })
    return true
  }, [])
  useEffect(() => {
    let active = true
    // React StrictMode can replay this effect; share the identity check.
    if (startup.current?.probe !== probe) {
      startup.current = { probe, result: (async () => {
        const data = await studyRequest('/identity')
        const next = signInIdentity(data, allowLegacyIdentityFallback(sharedApi))
        if (!next) return { error: data.error || '暂时无法确认书房身份，请确认登录后重试。' }
        return { next }
      })() }
    }
    async function check() {
      const {next, error} = await startup.current.result
      if (!active) return
      if (!next) {
        setIdentity(null)
        setNotice(error)
        setPhase('failed')
        return
      }
      setIdentity(next)
      if (next.mode === 'access') { setInvitation(null);setDevice(null) }
      else setDevice(readDevice())
      setPhase('ready')
    }
    void check()
    return () => { active = false }
  }, [probe])

  useEffect(() => {
    const acceptInvitation = () => {
      const next = readInvitation()
      if (next && identity?.mode !== 'access') {
        setInvitation(next)
        setNotice('')
      }
    }
    window.addEventListener('hashchange', acceptInvitation)
    return () => window.removeEventListener('hashchange', acceptInvitation)
  }, [identity])

  const end = useCallback((message) => {
    setLogin(null)
    setNotice(message)
    if (identity?.mode === 'invite') { setPhase('ready');return }
    setIdentity(null)
    // Refresh the server-verified role after an explicitly denied Access session.
    setPhase('failed')
  }, [identity])
  const lock = useCallback(async (session) => {
    setLogin(null)
    setPendingLock(session)
    setPhase('locking')
    const result = await studyRequest('/lock', { session, method: 'POST' })
    if (result.locked === true) {
      setPendingLock(null);setNotice('');setPhase('ready')
    } else {
      setNotice('尚未确认锁定成功，请重试。')
      setPhase('lock-failed')
    }
  }, [])
  async function unlock(event) {
    event.preventDefault()
    if (busy || !identity || remaining || pendingLock || phase !== 'ready') return
    const form = event.currentTarget
    const code = String(new FormData(form).get('code')).trim()
    setPhase('unlocking')
    const result = await studyRequest('/unlock?focus=2', { body: unlockBody(identity, code, invitation, device) })
    setPhase('ready')
    if (result.error) {
      setNotice(result.error)
      setCooldown(result)
      if (result.status === 403 || result.authDenied) { setIdentity(null);setPhase('failed') }
      return
    }
    if (acceptLogin(identity, result)) form.reset()
  }

  if (login) return <StudySession login={login} onEnd={end} onLock={lock} />

  const access = identity?.mode === 'access'
  const roleName = identity?.role === 'admin' ? '守护者' : '主人'
  const canUnlock = phase === 'ready' || phase === 'unlocking'
  return (
    <main className="moon-gate room-fallback grid min-h-dvh place-items-center px-4 py-8">
      <section className="w-full max-w-sm space-y-5 rounded-3xl border border-[#DFCEB8] bg-[#FAF8F5] p-6 text-center shadow-2xl sm:p-8">
        <BookOpen className="mx-auto size-8 text-[#9C7A54]" aria-hidden="true" />
        <h1 className="font-serif-cn text-2xl font-semibold text-[#30241F]">月光小屋</h1>
        <p className="text-sm tracking-widest text-[#805838]">属于我们的世界</p>
        {phase === 'checking' ? <p role="status" className="text-sm text-[#665951]">正在确认书房身份…</p>
          : pendingLock ? <>
            <p className="text-sm text-[#665951]">{phase === 'locking' ? '正在锁定书房…' : '请完成锁定后再进入。'}</p>
            {phase === 'lock-failed' && <button type="button" className="text-sm underline" onClick={() => lock(pendingLock)}>重试锁定</button>}
          </> : phase === 'failed' ? <button type="button" className="w-full rounded-xl bg-[#40332D] px-4 py-3 text-white"
            onClick={() => {setNotice('');setPhase('checking');setProbe(v => v + 1)}}>重新验证邮箱身份</button>
          : canUnlock && (access || invitation || device) ? (
            <form className="space-y-4" onSubmit={unlock}>
              <p className="text-sm text-[#665951]">{access ? '邮箱身份已验证：' + roleName + '。输入入口码进入书房。' : invitation ? '请输入入口码，绑定此浏览器。' : '请输入入口码，解锁书房。'}</p>
              <label className="block space-y-2 text-sm">入口码
                <input className="w-full rounded-xl border border-[#DFCEB8] bg-white px-4 py-3 text-center"
                  type="password" name="code" inputMode="numeric" autoComplete="off" required maxLength={4} disabled={busy || remaining > 0} />
              </label>
              <button className="w-full rounded-xl bg-[#40332D] px-4 py-3 text-white disabled:opacity-50" disabled={busy || remaining > 0}>
                {remaining ? remaining + ' 秒后重试' : access ? '进入书房' : invitation ? '绑定并进入' : '解锁'}
              </button>
              {!access && invitation && device && <button type="button" disabled={busy} className="text-sm underline"
                onClick={() => { setInvitation(null); setNotice('') }}>使用当前绑定</button>}
            </form>
          ) : <p className="text-sm text-[#665951]">请从你的私人邀请链接打开此页面。</p>}
        {notice && <p role="alert" className="text-sm text-[#843E3B]">{notice}</p>}
      </section>
    </main>
  )
}
