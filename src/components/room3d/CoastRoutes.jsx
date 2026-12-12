import { useEffect, useId, useRef, useState } from 'react'
import { Armchair, Croissant, Footprints, Shell, Signpost, Umbrella } from 'lucide-react'
import './coastRoutes.css'

const stops = [
  ['shade', Umbrella, '伞下歇一会'],
  ['bread', Croissant, '潮汐面包窗'],
  ['bench', Armchair, '灯塔长椅'],
  ['observatory', Shell, '潮间带观察屋'],
  ['walking', Footprints, '沿海散步'],
]

export default function CoastRoutes({ trigger, onChoose, visitor }) {
  const [open, setOpen] = useState(false)
  const routes = useId()
  const panel = useRef(null)
  useEffect(() => {
    if (!open) return
    const dismiss = e => {
      if (!panel.current?.contains(e.target) && !trigger.current?.contains(e.target)) setOpen(false)
    }
    const escape = e => {
      if (e.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus({ preventScroll: true })
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [open, trigger])
  return (
    <>
      <button type="button" ref={trigger} className="coast-action cove-toggle" aria-expanded={open}
        aria-controls={routes} onClick={() => setOpen(o => !o)}>
        <Signpost size={18} aria-hidden="true"/>去海边
      </button>
      <nav ref={panel} id={routes} aria-label="海边路牌" className="cove-routes" hidden={!open}>
        {stops.map(([id, Icon, name]) => visitor && id === 'bread' ? null : (
          <button type="button" key={id} onClick={() => {
            setOpen(false)
            onChoose(id)
          }}>
            <Icon size={18} aria-hidden="true"/>{name}
          </button>
        ))}
      </nav>
    </>
  )
}
