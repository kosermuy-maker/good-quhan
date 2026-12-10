import { useEffect, useRef, useState } from 'react'
import { Snowflake, Sun } from 'lucide-react'
import './pointsSeal.css'

// A persistent status, not a dialog. Joining an already-thawed room never replays an effect.
export default function PointsSeal({ held, points }) {
  const previous = useRef(held)
  const [thaw, setThaw] = useState(false)
  useEffect(() => {
    const melting = previous.current > held
    previous.current = held
    setThaw(melting)
    if (!melting) return
    const timer = setTimeout(() => setThaw(false), 2800)
    return () => clearTimeout(timer)
  }, [held])
  const Icon = held && !thaw ? Snowflake : Sun
  return <div role="status" className="points-seal-slot" aria-atomic="true">
    {(held > 0 || thaw) && <div className="points-seal" data-phase={thaw ? 'thaw' : 'frost'}>
      <span className="points-seal-gem" aria-hidden="true"><Icon size={21} strokeWidth={1.6} /></span>
      <div className="points-seal-copy">
        <strong>可用 {points - held} 分</strong>
        <span>{thaw ? '霜印融开 · ' : ''}冻结中 {held} 分 · 总计 {points} 分</span>
      </div>
      <span className="points-seal-stars" aria-hidden="true">✧</span>
    </div>}
  </div>
}
