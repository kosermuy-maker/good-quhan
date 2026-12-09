import { useEffect, useRef, useState } from 'react'
import { Snowflake, Sun } from 'lucide-react'
import './pointsSeal.css'

// A persistent status, not a dialog. Joining an already-thawed room never replays an effect.
export default function PointsSeal({ frozen, points }) {
  const previous = useRef(frozen)
  const [thaw, setThaw] = useState(false)
  useEffect(() => {
    const melting = previous.current && !frozen
    previous.current = frozen
    setThaw(melting)
    if (!melting) return
    const timer = setTimeout(() => setThaw(false), 2800)
    return () => clearTimeout(timer)
  }, [frozen])
  const Icon = frozen ? Snowflake : Sun
  return <div role="status" className="points-seal-slot" aria-atomic="true">
    {(frozen || thaw) && <div className="points-seal" data-phase={frozen ? 'frost' : 'thaw'}>
      <span className="points-seal-gem" aria-hidden="true"><Icon size={21} strokeWidth={1.6} /></span>
      <div className="points-seal-copy">
        <strong>{frozen ? '积分已冰封' : '积分已解冻'} · {points} 分</strong>
        <span>{frozen ? '暂停花分，攒分、用券照常。' : '冰晶融开了，又可以花分啦。'}</span>
      </div>
      <span className="points-seal-stars" aria-hidden="true">✧</span>
    </div>}
  </div>
}
