import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, Waves } from 'lucide-react'
import { CLOSE_BOTTLE_TIDE } from '../data/bottleTide'
import './greenhouse/bottleTide.css'

export function BottleTideTrigger({ triggerRef, onClick }) {
  return (
    <button ref={triggerRef} type="button" className="bottle-tide-trigger" aria-haspopup="dialog" onClick={onClick}>
      <Waves size={16} aria-hidden="true" /> 瓶中潮汐
    </button>
  )
}

export default function BottleTideDialog({ onClose, triggerRef, phase }) {
  const dialogRef = useRef(null)
  const iframeRef = useRef(null)
  const backRef = useRef(null)
  const [loaded, setLoaded] = useState(false)
  const [url] = useState(() => {
    // Relative to the page, not the module in /assets or the host root.
    const page = new URL('./experiences/bottle-tide/index.html', document.baseURI)
    if (phase === 'night') page.searchParams.set('time', 'night')
    return page
  })

  useLayoutEffect(() => {
    const dialog = dialogRef.current
    const opener = triggerRef.current
    const closeFromFrame = (event) => {
      if (event.origin === url.origin && event.source === iframeRef.current?.contentWindow && event.data === CLOSE_BOTTLE_TIDE) onClose()
    }
    window.addEventListener('message', closeFromFrame)
    dialog.showModal()
    backRef.current?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener('message', closeFromFrame)
      if (dialog.open) dialog.close()
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [onClose, triggerRef, url])

  function cancel(event) {
    event.preventDefault()
    onClose()
  }

  return (
    <dialog className="bottle-tide-dialog" aria-labelledby="bottle-tide-title" ref={dialogRef} onCancel={cancel}>
      <div className="bottle-tide-dialog-inner">
        <header>
          <h2 id="bottle-tide-title">窗边标本 <span>·</span> 瓶中潮汐</h2>
          <button ref={backRef} type="button" onClick={onClose}><ArrowLeft size={16} aria-hidden="true" /> 回花房</button>
        </header>
        {!loaded && <p role="status">正在靠近窗边的小海…</p>}
        <iframe title="瓶中潮汐互动小海" ref={iframeRef} src={url.href} referrerPolicy="no-referrer" onLoad={() => setLoaded(true)} />
      </div>
    </dialog>
  )
}
