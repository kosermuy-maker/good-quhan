import { useEffect, useId, useRef, useState } from 'react'
import { Signpost } from 'lucide-react'
import SeaChart from '../../game/SeaChart'
import './coastRoutes.css'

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
        <SeaChart visitor={visitor} onChoose={id => { setOpen(false); onChoose(id) }}/>
      </nav>
    </>
  )
}
