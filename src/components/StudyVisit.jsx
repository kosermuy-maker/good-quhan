import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Coffee, RefreshCw } from 'lucide-react'
import Greenhouse from './Greenhouse'
import World from '../game/World'
import { studyPhase } from '../utils/studyClock'
import { VISIT_CUP_LENGTH, VISIT_EMOJIS, VISIT_HEARTBEAT } from '../utils/visits'

const StudyRoom3D = lazy(() => import('./StudyRoom3D'))
const button = 'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#DDCABB] px-3 py-2 text-sm disabled:opacity-45'

export default function StudyVisit({ requestVisit, requestGreenhouse, snapshot, page, setPage, children, onLock, timeZone }) {
  const [coastStage, setCoastStage] = useState(null)
  const [floor, setFloor] = useState('study')
  const [greenhousePlant, setGreenhousePlant] = useState(null)
  const [greenhouseChime, setGreenhouseChime] = useState(null)
  const chimeButtonRef = useRef(null)
  const upstairs = floor === 'greenhouse'
  function chooseFloor(value) {
    setCoastStage(null)
    setFloor(value==='coast'?'house':value)
    if(value==='coast')setCoastStage('bench')
    setCameraView({ id: 'overview' })
  }
  const [room, setRoom] = useState(null)
  const [phase, setPhase] = useState(studyPhase)
  const [cameraView, setCameraView] = useState({ id: 'overview' })
  const onSeat = () => setCameraView(({id}) => ({ id: id === 'skylight' ? 'overview' : 'skylight' }))
  const onPlanter = () => setCameraView(({id}) => ({ id: id === 'planter' ? 'overview' : 'planter' }))
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const visit = useRef(null)
  const retryCup = useRef(null)
  const visiting = page === 'visit'
  const active = visiting && Boolean(room?.activeUntil)

  useEffect(() => {
    let mounted = true
    let syncing = false
    function leave() {
      const id = visit.current
      visit.current = null
      if (id) void requestVisit({ type: 'leave', id }, true)
    }
    async function sync() {
      if (!mounted || document.hidden || syncing) return
      syncing = true
      if (!visiting) {
        const data = await requestVisit()
        syncing = false
        if (mounted && !data.error) setRoom({...data, activeUntil:null})
        if (mounted && data.error) setNotice(data.error)
        return
      }
      const id = (visit.current ??= crypto.randomUUID())
      const data = await requestVisit({ type: 'enter', id })
      syncing = false
      if (!mounted || visit.current !== id) return
      if (data.error) {
        if (data.status === 409) visit.current = null
        setRoom((current) => current ? { ...current, activeUntil: null } : current)
        setNotice(data.error)
        return
      }
      setRoom((current) => current?.serverTime > data.serverTime ? current : data)
      setPhase(studyPhase())
    }
    void sync()
    const timer = setInterval(sync, VISIT_HEARTBEAT)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pagehide', leave)
    window.addEventListener('pageshow', sync)
    return () => {
      mounted = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pagehide', leave)
      window.removeEventListener('pageshow', sync)
      leave()
    }
  }, [requestVisit, visiting])

  async function interact(type, emoji) {
    const id = visit.current
    if (busy || !id) return
    setBusy(true)
    const body = { type, id, ...(type === 'emoji' ? { emoji } : {}) }
    if (type === 'cup') {
      const text = message.trim()
      const requestId = retryCup.current?.text === text ? retryCup.current.requestId : crypto.randomUUID()
      retryCup.current = { text, requestId }
      Object.assign(body, { message: text, requestId })
    }
    const data = await requestVisit(type === 'refresh' ? undefined : body)
    setBusy(false)
    if (visit.current !== id) return
    if (data.error) {
      setNotice(data.error)
      return
    }
    setRoom((current) => current?.serverTime > data.serverTime ? current : data)
    setPhase(studyPhase())
    if (type === 'cup') {
      retryCup.current = null
      setMessage('')
    }
    setNotice({ refresh: '布置已刷新。', emoji: '表情已送出。', cup: '马克杯已留在她桌上，会放一天。' }[type])
  }

  const cupTime = room?.cup && new Intl.DateTimeFormat('zh-CN', {
    timeZone, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(room.cup.leftAt)

  return <World admin state={snapshot.state} tab={page} setTab={setPage} onLock={onLock}
    unread={snapshot.unreadNotes} floor={floor} coast={coastStage} choose={chooseFloor}
    look={id=>{chooseFloor('study');setCameraView({id})}}
    toast={!room && notice}
    scene={sceneProps => room ? <Suspense fallback={<div className="room-fallback absolute inset-0" />}>
            <StudyRoom3D cameraView={cameraView} studyPhase={phase} decor={room.equipped}
              visitorView visitorActive={active} visitorCup={Boolean(room.cup)}
              coastStage={coastStage} onCoastStage={setCoastStage}
              houseFloor={floor} {...sceneProps} greenhousePlant={greenhousePlant}
              onGreenhousePlanter={onPlanter} onGreenhouseSeat={onSeat}
              greenhouseChime={greenhouseChime} onGreenhouseChime={() => {setPage("garden");chimeButtonRef.current?.click()}} />
          </Suspense> : <p className="grid h-full place-items-center text-sm text-white" role="status">正在打开书房…</p>}>
      {children}
      <div hidden={page!=='garden'}>
          <Greenhouse role="admin" request={requestGreenhouse} active={upstairs} onPlant={setGreenhousePlant}
            view={cameraView.id} onSeat={onSeat} onPlanter={onPlanter} chimeButtonRef={chimeButtonRef} onChime={setGreenhouseChime} />
      </div>
      {visiting && <button type="button" className={button} onClick={() => interact('refresh')} disabled={busy || !active}>
        <RefreshCw className="size-4" /> 刷新布置
      </button>}
        {visiting && <section className="space-y-4 rounded-2xl border border-[#E8D8C7] bg-[#FFFAF3] p-4">
          <p className="text-sm text-[#674B3D]" role="status">{active ? '来访中' : '等待连上书房'}</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="送个小表情">
            {VISIT_EMOJIS.map(([emoji, label]) => <button key={emoji} type="button" className={button}
              aria-label={`发送${label}表情`} onClick={() => interact('emoji', emoji)} disabled={busy || !active}>
              {emoji}
            </button>)}
          </div>
          <form className="space-y-2 border-t border-[#E8D8C7] pt-4" onSubmit={(event) => { event.preventDefault(); void interact('cup') }}>
            <label className="block text-sm font-medium">杯边的话
              <input className="mt-2 w-full rounded-lg border border-[#DDCABB] bg-white px-2.5 py-2" value={message}
                placeholder="可以留空" aria-describedby="visit-count" maxLength={VISIT_CUP_LENGTH * 2}
                onChange={(event) => setMessage(event.target.value)} />
            </label>
            <p id="visit-count" className="text-xs text-[#765648]">{[...message.trim()].length} / {VISIT_CUP_LENGTH} 字</p>
            <button type="submit" className={button + ' bg-[#5A3D32] text-white'}
              disabled={busy || !active || [...message.trim()].length > VISIT_CUP_LENGTH}>
              <Coffee className="size-4" aria-hidden="true" /> 留个马克杯
            </button>
          </form>
          {room?.cup && <p className="wrap-anywhere border-t border-[#E8D8C7] pt-3 text-sm">上一次留杯 · {cupTime}{room.cup.message && <><br />{room.cup.message}</>}</p>}
          {notice && <p role="status" className="text-sm text-[#814531]">{notice}</p>}
        </section>}
  </World>
}
