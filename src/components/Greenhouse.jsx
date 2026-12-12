import { useEffect, useRef, useState } from 'react'
import { Armchair, Bell, CloudRain, Droplet, Droplets, Gift, Leaf, Moon, Sprout, Star } from 'lucide-react'
import { FLOWERS, FLOWER_MARKS, FULL_BLOOM, flowerStage } from '../data/greenhouse'
import { STUDY_ZONE } from '../utils/studyClock'
import { playWindChime } from './greenhouse/chime'
import { startRain } from './greenhouse/rain'
import GreenhouseGames from './greenhouse/GreenhouseGames'
import MoonPuzzle from './MoonPuzzle'
import './Greenhouse.css'

const dayLabel = new Intl.DateTimeFormat('zh-CN', { timeZone: STUDY_ZONE, month: 'long', day: 'numeric' })
const markIcons = { moon: Moon, star: Star, rain: Droplet }
const flowerRoles = [['owner', '书房主人'], ['admin', '来访者']]

export default function Greenhouse({ role, request, active, onPlant, view, onSeat, onPlanter, rewards, dispatch, chimeButtonRef, onChime }) {
  const [room, setRoom] = useState(null)
  const [choice, setChoice] = useState('daisy')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const [rain, setRain] = useState(false)
  const [chimeBusy, setChimeBusy] = useState(false)
  const [chimeNotice, setChimeNotice] = useState('')
  const [chimePulse, setChimePulse] = useState(0)
  const chimeAudio = useRef({ stop: null, active: false, epoch: 0 })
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
    const sound = chimeAudio.current
    sound.active = active
    return () => {
      sound.active = false
      sound.epoch++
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
    if (inFlight.current) return false
    inFlight.current = true
    manualEpoch.current++
    setBusy(true)
    const data = await request(action)
    inFlight.current = false
    setBusy(false)
    if (data.error) {
      setNotice(data.error)
      return false
    }
    setLoadError('')
    setRoom(data)
    setNotice(action.type === 'plant' ? '种下了，等第一点新绿。' : action.type === 'water' ? '今天的水已经浇下。' : '')
    return true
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

  const chimeAvailable = room != null && Object.hasOwn(room, 'chime')
  const chimeId = role === 'owner' ? room?.chime?.id : null
  useEffect(() => {
    onChime?.({ enabled: chimeAvailable, unread: Boolean(chimeId), pulse: chimePulse })
  }, [onChime, chimeAvailable, chimeId, chimePulse])

  async function ringOrListen() {
    if (!active || !chimeAvailable || chimeBusy || inFlight.current) return
    const sound = chimeAudio.current
    const epoch = ++sound.epoch
    setChimeBusy(true)
    setChimeNotice('')
    try {
      if (role === 'admin') {
        if (await tend({ type: 'ringChime' })) {
          setChimePulse(Date.now())
          setChimeNotice('留好啦。她下次来花房，会看见风铃旁的一颗星。')
        }
      } else if (chimeId) {
        sound.stop?.()
        const stop = await playWindChime()
        if (!sound.active || sound.epoch !== epoch) return stop()
        sound.stop = stop
        setChimePulse(Date.now())
        if (await tend({ type: 'hearChime', id: chimeId })) setChimeNotice('听到啦。')
      }
    } catch {
      setChimeNotice('这个设备暂时播不了风铃。星星会留在这里。')
    } finally {
      setChimeBusy(false)
    }
  }

  const flower = room?.plant && FLOWERS[room.plant.species]
  const count = room?.care.length ?? 0
  const stage = flowerStage(count)
  const caredToday = room?.care.some((entry) => entry.day === room.today && entry.role === role)
  const marks = room?.marks ?? {}
  const signLit = Boolean(marks.owner && marks.admin)
  const bloomGift = rewards?.bloomGiftUsed ? 'used' : room?.bloomGift

  const species = room?.plant?.species
  const wet = Boolean(room?.care.some(entry => entry.day === room.today))
  useEffect(() => {
    onPlant({ species, level: stage.level, wet })
  }, [onPlant, species, stage.level, wet])

  if (!active) return null
  const seated = view === 'skylight'
  const nearPot = view === 'planter'

  return (
    <section className="greenhouse-tending" aria-labelledby="greenhouse-pot-title">
      <div className="house-greenhouse-actions">
        <button type="button" className="greenhouse-outline" aria-pressed={seated} onClick={onSeat}>
          <Armchair aria-hidden="true" size={16} /> {seated ? '回到花房全景' : '坐下看看天窗'}
        </button>
        <button type="button" className="greenhouse-outline" aria-pressed={nearPot} onClick={onPlanter}>
          <Sprout aria-hidden="true" size={16} /> {nearPot ? '回到花房全景' : '近看花盆'}
        </button>
        <button type="button" className="greenhouse-outline" aria-pressed={rain} onClick={toggleRain}>
          <CloudRain aria-hidden="true" size={16} /> {rain ? '关闭雨声' : '播放轻雨'}
        </button>
      </div>
      {chimeAvailable && <section className="greenhouse-wind-chime" aria-labelledby="greenhouse-chime-title" data-unread={Boolean(chimeId)}>
        <div>
          <h3 id="greenhouse-chime-title"><Bell size={15} aria-hidden="true" /> 风铃留响</h3>
          <p className="greenhouse-muted">{role === 'admin' ? '给她留一声风铃。只留最新一声，不会打扰她。'
            : chimeId ? '他给你留了一声风铃。想听的时候再点。' : '没有新的风铃，花房很安静。'}</p>
        </div>
        <button ref={chimeButtonRef} type="button" className="greenhouse-outline" disabled={busy || chimeBusy || (role === 'owner' && !chimeId)} onClick={ringOrListen}>
          {chimeId && <Star size={14} aria-hidden="true" />} {role === 'admin' ? '轻摇风铃' : '听一下'}
        </button>
        {chimeNotice && <p className="greenhouse-muted" role="status">{chimeNotice}</p>}
      </section>}
      {room?.games && <GreenhouseGames games={room.games} role={role} busy={busy} play={tend} />}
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
          {role === 'owner' && rewards && <section className="greenhouse-bloom-gift" aria-labelledby="bloom-gift-title">
            <h3 id="bloom-gift-title"><Gift size={16} aria-hidden="true" /> 花开礼物</h3>
            <p className="greenhouse-muted" role="status">{bloomGift === 'used' ? '这次免费的月卡拼图机会已使用。'
              : bloomGift === 'ready' ? '可以免费拼一次，无需积分，也不占每周免费券。'
                : '花开后，送你一次免费的月卡拼图机会。'}</p>
            {['ready', 'used'].includes(bloomGift) && <details>
              <summary className="greenhouse-outline">打开月卡拼图</summary>
              <MoonPuzzle rewards={rewards} dispatch={dispatch} bloomGift={bloomGift} />
            </details>}
          </section>}
          <section className="greenhouse-flower-sign" aria-labelledby="flower-sign-title" data-lit={signLit}>
            <h3 id="flower-sign-title">月光花签</h3>
            <p className="greenhouse-muted" role="status">{signLit ? '你们的小木牌亮了。' : '各留一个印记，一起点亮小木牌。'}</p>
            <dl className="greenhouse-sign-marks">
              {flowerRoles.map(([id, label]) => {
                const Icon = markIcons[marks[id]]
                return <div key={id}><dt>{label}</dt><dd>{Icon && <Icon size={15} aria-hidden="true" />}
                  {FLOWER_MARKS[marks[id]] ?? '还没留印记'}</dd></div>
              })}
            </dl>
            <div className="greenhouse-mark-picker" role="group" aria-label="我的花签印记">
              {Object.entries(FLOWER_MARKS).map(([mark, label]) => {
                const Icon = markIcons[mark]
                return <button className="greenhouse-outline" type="button" key={mark} disabled={busy}
                  aria-pressed={marks[role] === mark} onClick={() => tend({ type: 'markFlower', mark })}>
                  <Icon size={15} aria-hidden="true" /> {label}
                </button>
              })}
            </div>
          </section>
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
