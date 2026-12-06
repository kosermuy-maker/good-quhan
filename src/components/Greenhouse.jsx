import { useEffect, useRef, useState } from 'react'
import { Armchair, CloudRain, Droplets, Leaf, Sprout } from 'lucide-react'
import { FLOWERS, FULL_BLOOM, flowerStage } from '../data/greenhouse'
import { STUDY_ZONE } from '../utils/studyClock'
import { startRain } from './greenhouse/rain'
import './Greenhouse.css'

const dayLabel = new Intl.DateTimeFormat('zh-CN', { timeZone: STUDY_ZONE, month: 'long', day: 'numeric' })

export default function Greenhouse({ role, request, active, onPlant, seated, onSeat }) {
  const [room, setRoom] = useState(null)
  const [choice, setChoice] = useState('daisy')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const [rain, setRain] = useState(false)
  const audio = useRef({ stop: null, revision: 0 })
  const inFlight = useRef(false)
  const manualEpoch = useRef(0)

  useEffect(() => {
    const sound = audio.current
    const reset = requestAnimationFrame(() => { if (!active) setRain(false) })
    return () => {
      cancelAnimationFrame(reset)
      sound.revision++
      sound.stop?.()
      sound.stop = null
    }
  }, [active])

  useEffect(() => {
    let alive = true
    let polling = false
    async function refresh() {
      if (document.hidden || polling || inFlight.current) return
      polling = true
      const epoch = manualEpoch.current
      const data = await request()
      polling = false
      if (!alive || epoch !== manualEpoch.current) return
      if (data.error) setLoadError(data.error)
      else {
        setLoadError('')
        setRoom(data)
      }
    }
    void refresh()
    const timer = setInterval(refresh, active ? 3500 : 12_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [request, active])

  async function tend(action) {
    if (inFlight.current) return
    inFlight.current = true
    manualEpoch.current++
    setBusy(true)
    const data = await request(action)
    inFlight.current = false
    setBusy(false)
    if (data.error) return setNotice(data.error)
    setLoadError('')
    setRoom(data)
    setNotice(action.type === 'plant' ? '种下了，等第一点新绿。' : '今天的水已经浇下。')
  }

  async function toggleRain() {
    const sound = audio.current
    const version = ++sound.revision
    if (sound.stop) {
      sound.stop()
      sound.stop = null
      setRain(false)
      return
    }
    try {
      const stop = await startRain()
      if (version !== sound.revision) return stop()
      sound.stop = stop
      setRain(true)
    } catch {
      if (version === sound.revision) setNotice('这个设备暂时播不了雨声。')
    }
  }

  const flower = room?.plant && FLOWERS[room.plant.species]
  const count = room?.care.length ?? 0
  const stage = flowerStage(count)
  const caredToday = room?.care.some((entry) => entry.day === room.today && entry.role === role)

  const species = room?.plant?.species
  useEffect(() => {
    onPlant({ species, level: stage.level })
  }, [onPlant, species, stage.level])

  if (!active) return null

  return (
    <section className="greenhouse-tending" aria-labelledby="greenhouse-pot-title">
      <div className="house-greenhouse-actions">
        <button type="button" className="greenhouse-outline" aria-pressed={seated} onClick={onSeat}>
          <Armchair aria-hidden="true" size={16} /> {seated ? '回到花房全景' : '坐下看看天窗'}
        </button>
        <button type="button" className="greenhouse-outline" aria-pressed={rain} onClick={toggleRain}>
          <CloudRain aria-hidden="true" size={16} /> {rain ? '关闭雨声' : '播放轻雨'}
        </button>
      </div>
      <div className="greenhouse-pot-mark"><Sprout size={23} aria-hidden="true" /></div>
      <h2 id="greenhouse-pot-title">共享花盆</h2>
      {loadError ? <p role="status">{loadError}</p> : !room ? <p role="status">正在同步花盆…</p> : flower ? (
        <>
          <div className="greenhouse-growth">
            <span>{flower.name}</span><span>{stage.name}</span>
          </div>
          <progress aria-label="开花进度" value={count} max={FULL_BLOOM} />
          <p className="greenhouse-muted">{count} / {FULL_BLOOM} 次照料 · 花会慢慢长，隔几天再来也可以。</p>
          <button className="greenhouse-primary" type="button" disabled={busy || caredToday || count >= FULL_BLOOM}
            onClick={() => tend({ type: 'water' })}>
            <Droplets size={16} aria-hidden="true" />
            {count >= FULL_BLOOM ? '花开好了' : caredToday ? '今天已浇水' : '浇一点水'}
          </button>
          <h3>照料痕迹</h3>
          {count ? <ol className="greenhouse-care">
            {room.care.slice(0, 6).map((entry) => <li key={entry.day + entry.role}>
              <span><i data-role={entry.role} />{entry.role === 'owner' ? '书房主人' : '来访者'}浇了水</span>
              <time dateTime={entry.day}>{dayLabel.format(entry.wateredAt)}</time>
            </li>)}
          </ol> : <p className="greenhouse-muted">刚种下，还没有浇水记录。</p>}
        </>
      ) : role === 'owner' ? (
        <>
          <p className="greenhouse-muted">选一朵花种下。你们每天各可以浇一次水。</p>
          <fieldset className="greenhouse-choices" aria-label="选择花种">
            {Object.entries(FLOWERS).map(([id, item]) => <label key={id} style={{ '--flower-color': item.color }}>
              <input type="radio" name="flower" value={id} checked={choice === id} onChange={() => setChoice(id)} />
              <Leaf size={16} aria-hidden="true" />
              <span>{item.name}<small>{item.detail}</small></span>
            </label>)}
          </fieldset>
          <button className="greenhouse-primary" type="button" disabled={busy}
            onClick={() => tend({ type: 'plant', species: choice })}><Sprout size={16} aria-hidden="true" /> 种下这朵花</button>
        </>
      ) : <p>等书房主人选好花种，就可以一起照料了。</p>}
      {notice && <p className="greenhouse-notice" role="status">{notice}</p>}
    </section>
  )
}
