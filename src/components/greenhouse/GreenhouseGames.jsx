import { useRef, useState } from 'react'
import { Flower2, PencilLine } from 'lucide-react'
import { mosaicPattern, mosaicSolved, POINT_LIMIT, POINT_MAX, STROKE_LIMIT } from '../../data/greenhouseGames'

function Stroke({ entry }) {
  const points = entry.points.map((point) => point.join(',')).join(' ')
  const color = entry.role === 'owner' ? '#fff0c9' : '#e1f4ff'
  const [x, y] = entry.points[0]
  return <polyline points={entry.points.length === 1 ? x + ',' + y + ' ' + (x + .1) + ',' + y : points}
    fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
}

function MistWindow({ window, role, busy, play }) {
  const [viewPrevious, setViewPrevious] = useState(false)
  const [draft, setDraft] = useState(null)
  const [drawing, setDrawing] = useState(false)
  const pen = useRef(null)
  const svg = useRef(null)
  const editable = !busy && !draft && !viewPrevious && window.strokes.length < STROKE_LIMIT

  function point(event, box) {
    const normalize = (n) => Math.round(Math.max(0, Math.min(1, n)) * POINT_MAX)
    return [normalize((event.clientX - box.left) / box.width), normalize((event.clientY - box.top) / box.height)]
  }

  function begin(event) {
    if (!editable || pen.current || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const box = svg.current.getBoundingClientRect()
    const entry = { id: crypto.randomUUID(), sheet: window.sheet, role, points: [point(event, box)] }
    pen.current = { pointerId: event.pointerId, entry, box }
    setDrawing(true)
    setDraft(entry)
  }

  function move(event) {
    const active = pen.current
    if (!active || active.pointerId !== event.pointerId) return
    const next = point(event, active.box)
    const points = active.entry.points
    const last = points.at(-1)
    if (Math.hypot(next[0] - last[0], next[1] - last[1]) < 5) return
    // Downsample older points so a long gesture can still continue to the final position.
    const kept = points.length < POINT_LIMIT ? points : points.filter((_, i) => i % 2 === 0)
    active.entry = { ...active.entry, points: [...kept, next] }
    setDraft(active.entry)
  }

  async function save(entry) {
    if (await play({ type: 'windowStroke', sheet: entry.sheet, id: entry.id, points: entry.points })) setDraft(null)
  }

  function end(event, cancelled) {
    const active = pen.current
    if (!active || active.pointerId !== event.pointerId) return
    if (!cancelled) move(event)
    pen.current = null
    setDrawing(false)
    if (cancelled) setDraft(null)
    else void save(active.entry)
  }

  const saved = viewPrevious ? window.previous : window.strokes
  const showDraft = !viewPrevious && draft && draft.sheet === window.sheet && !saved.some(({ id }) => id === draft.id)
  return <div className="greenhouse-game">
    <h3>雾窗接画</h3>
    <p className="greenhouse-muted">{viewPrevious ? '上一幅合画，只看看。' : '用手指或鼠标划开水雾。抬手就保存，下次上楼还能接着画。'}</p>
    <div className="mist-window" data-editable={editable} ref={svg}
      role="img" aria-label={viewPrevious ? '上一幅雾窗合画' : '可以用触屏或鼠标画画的雾窗'}
      onPointerDown={begin} onPointerMove={move} onPointerUp={(event) => end(event, false)}
      onPointerCancel={(event) => end(event, true)} onLostPointerCapture={(event) => end(event, true)}>
      <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
        {saved.map((entry) => <Stroke key={entry.id} entry={entry} />)}
        {showDraft && <Stroke entry={draft} />}
      </svg>
    </div>
    <p className="mist-legend">暖光是主人，蓝光是访客。{window.strokes.length >= STROKE_LIMIT && '这幅已经画满了。'}</p>
    <div className="greenhouse-game-bar">
      {window.previous.length > 0 && <button type="button" className="greenhouse-outline" onClick={() => setViewPrevious(!viewPrevious)}>
        {viewPrevious ? '回到这一幅' : '看看上一幅'}</button>}
      {!viewPrevious && draft && !drawing && !busy && <>
        {draft.sheet === window.sheet && <button type="button" className="greenhouse-outline" onClick={() => save(draft)}>重试保存</button>}
        <button type="button" className="greenhouse-outline" onClick={() => setDraft(null)}>放下未保存的笔画</button>
      </>}
      {!viewPrevious && window.strokes.length > 0 && !draft && <button type="button" className="greenhouse-outline" disabled={busy}
        onClick={() => play({ type: 'windowNext', sheet: window.sheet })}>留存这幅，画新的</button>}
    </div>
  </div>
}

const colorName = ['奶白', '浅紫']
function Mosaic({ board, busy, play }) {
  const [selection, setSelection] = useState(null)
  const picked = selection?.revision === board.revision ? selection.index : null
  const pattern = mosaicPattern(board.round)
  const solved = mosaicSolved(board.round, board.cells)
  function choose(index) {
    if (picked === null) setSelection({ index, revision: board.revision })
    else {
      setSelection(null)
      if (picked !== index && board.cells[picked] !== board.cells[index]) {
        void play({ type: 'mosaicSwap', from: picked, to: index, revision: board.revision })
      }
    }
  }
  return <div className="greenhouse-game">
    <h3>花圃拼色</h3>
    <p className="greenhouse-muted">点两盆花交换位置，照着样摆。你摆几盆，TA 下次可以接着摆。</p>
    <div className="mosaic-layout">
      <div><small>花样 · {pattern.name}</small><div className="mosaic-target" aria-label={'样式：' + pattern.cells.map((color) => colorName[color]).join('、')}>
        {pattern.cells.map((color, i) => <span key={i} data-color={color} aria-hidden="true"><Flower2 size={15} /></span>)}
      </div></div>
      <div><small>你们的花圃</small><div className="mosaic-board" data-solved={solved}>
        {board.cells.map((color, i) => <button key={i} type="button" data-color={color} aria-pressed={picked === i}
          aria-label={'第' + (i + 1) + '格：' + colorName[color]} disabled={busy || solved} onClick={() => choose(i)}>
          <Flower2 aria-hidden="true" size={24} /></button>)}
      </div></div>
    </div>
    {solved && <div className="greenhouse-game-bar">
      <p className="mosaic-lit" role="status">拼好了，花圃亮灯了！</p>
      <button type="button" className="greenhouse-outline" disabled={busy}
        onClick={() => play({ type: 'mosaicNext', round: board.round, revision: board.revision })}>换一个花样</button>
    </div>}
  </div>
}

export default function GreenhouseGames({ games, role, busy, play }) {
  const [open, setOpen] = useState(null)
  return <>
    <div className="greenhouse-game-bar" aria-label="花房小游戏">
      <button type="button" className="greenhouse-outline" aria-expanded={open === 'mist'} aria-controls="greenhouse-mist"
        onClick={() => setOpen(open === 'mist' ? null : 'mist')}><PencilLine size={16} aria-hidden="true" /> 雾窗接画</button>
      <button type="button" className="greenhouse-outline" aria-expanded={open === 'mosaic'} aria-controls="greenhouse-mosaic"
        onClick={() => setOpen(open === 'mosaic' ? null : 'mosaic')}><Flower2 size={16} aria-hidden="true" /> 花圃拼色</button>
    </div>
    <div id="greenhouse-mist" hidden={open !== 'mist'}><MistWindow window={games.window} role={role} busy={busy} play={play} /></div>
    <div id="greenhouse-mosaic" hidden={open !== 'mosaic'}><Mosaic board={games.mosaic} busy={busy} play={play} /></div>
  </>
}
