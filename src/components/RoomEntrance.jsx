import { useEffect } from 'react'
import { ArrowRight, BookOpen } from 'lucide-react'

export default function RoomEntrance({ onFinish }) {
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMotionChange = (event) => {
      if (event.matches) onFinish()
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onFinish()
    }
    const timer = setTimeout(onFinish, 1320)
    motion.addEventListener('change', onMotionChange)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      clearTimeout(timer)
      motion.removeEventListener('change', onMotionChange)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onFinish])

  return (
    <div className="room-entrance" role="region" aria-label="书房入场动画">
      <div className="room-entrance-page room-entrance-left" aria-hidden="true" />
      <div className="room-entrance-page room-entrance-right" aria-hidden="true" />
      <div className="room-entrance-title" aria-hidden="true">
        <span className="room-entrance-seal"><BookOpen className="size-7" strokeWidth={1.3} /></span>
        <p className="font-serif-cn text-lg font-semibold tracking-[0.12em] sm:text-2xl">月光小屋 · 属于我们的世界</p>
      </div>
      <button type="button" className="room-entrance-skip" onClick={onFinish}>
        跳过动画 <ArrowRight className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  )
}
