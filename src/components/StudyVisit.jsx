import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Coffee, RefreshCw } from 'lucide-react'
import Greenhouse from './Greenhouse'
import HouseFloorNav from './HouseFloorNav'
import { initialHouseView } from '../data/moonlightHouse'
import { studyPhase } from '../utils/studyClock'
import { VISIT_CUP_LENGTH, VISIT_EMOJIS, VISIT_HEARTBEAT } from '../utils/visits'

const StudyRoom3D = lazy(() => import('./StudyRoom3D'))
const cameras = [['overview', '全景书房'], ['desk', '书桌特写'], ['cat', '看看小猫']]
const button = 'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[#DDCABB] px-3 py-2 text-sm disabled:opacity-45'

export default function StudyVisit({ requestVisit, requestGreenhouse, onBack, timeZone }) {
  const [coastStage, setCoastStage] = useState(null)
  const [floor, setFloor] = useState(initialHouseView)
  const [greenhousePlant, setGreenhousePlant] = useState(null)
  const [greenhouseChime, setGreenhouseChime] = useState(null)
  const chimeButtonRef = useRef(null)
  const upstairs = floor === 'greenhouse'
  function chooseFloor(value) {
    setCoastStage(null)
    setFloor(value)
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
  const active = Boolean(room?.activeUntil)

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
  }, [requestVisit])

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

  return (
    <main className="min-h-dvh bg-[#F8F1E7] text-[#392B25]">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
        <button type="button" className={button} onClick={onBack}><ArrowLeft className="size-4" aria-hidden="true" /> 返回后台</button>
        <h1 className="font-serif-cn text-xl font-semibold">探望她的书房</h1>
        <button type="button" className={button} onClick={() => interact('refresh')} disabled={busy || !active}>
          <RefreshCw className="size-4" aria-hidden="true" /> 刷新布置
        </button>
      </header>
      <div className="mx-auto grid max-w-6xl gap-4 px-4 pb-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className={`relative overflow-hidden rounded-2xl bg-[#221c27] lg:h-[78dvh] ${floor === 'house' || coastStage ? 'h-[70dvh]' : 'h-[max(48dvh,280px)]'}`}>
          {room ? <Suspense fallback={<div className="room-fallback absolute inset-0" />}>
            <StudyRoom3D cameraView={cameraView} studyPhase={phase} decor={room.equipped}
              visitorView visitorActive={active} visitorCup={Boolean(room.cup)}
              coastStage={coastStage} onCoastStage={setCoastStage}
              houseFloor={floor} onHouseFloor={chooseFloor} greenhousePlant={greenhousePlant}
              onGreenhousePlanter={onPlanter} onGreenhouseSeat={onSeat}
              greenhouseChime={greenhouseChime} onGreenhouseChime={() => chimeButtonRef.current?.click()} />
          </Suspense> : <p className="grid h-full place-items-center text-sm text-white" role="status">正在打开书房…</p>}
          <div className="absolute left-3 top-3 z-20"><HouseFloorNav floor={floor} onChange={chooseFloor} /></div>
          {!coastStage && floor === 'study' && <nav aria-label="探望视角" className="absolute bottom-3 left-3 right-3 z-20 flex w-fit flex-wrap gap-1 rounded-xl bg-[#221c27]/90 p-1 text-[#FFF4E8]">
            {cameras.map(([id, label]) => <button key={id} type="button" aria-pressed={cameraView.id === id}
              className="rounded-lg px-2.5 py-2 text-sm aria-pressed:bg-[#F8E8D5] aria-pressed:text-[#38271F]"
              onClick={() => { setFloor('study'); setCameraView({ id }) }}>{label}</button>)}
          </nav>}
        </div>
        <div className={upstairs ? 'house-greenhouse-panel rounded-2xl' : undefined}>
          <Greenhouse role="admin" request={requestGreenhouse} active={upstairs} onPlant={setGreenhousePlant}
            view={cameraView.id} onSeat={onSeat} onPlanter={onPlanter} chimeButtonRef={chimeButtonRef} onChime={setGreenhouseChime} />
        {!upstairs && <section className="space-y-4 rounded-2xl border border-[#E8D8C7] bg-[#FFFAF3] p-4">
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
        </div>
      </div>
    </main>
  )
}
