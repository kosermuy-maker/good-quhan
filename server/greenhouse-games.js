import { POINT_MAX, POINT_LIMIT, STROKE_LIMIT, MOSAIC_START, mosaicPattern } from '../src/data/greenhouseGames.js'

const active = 'EXISTS (SELECT 1 FROM sessions WHERE token=? AND role=? AND expires>?)'
const invalid = () => ({ status: 400, error: '这次操作无效，请重试。' })
const conflict = (error) => ({ status: 409, error })
const counter = (value) => Number.isSafeInteger(value) && value >= 0
const position = (value) => counter(value) && value < 9
const validPoints = (points) => Array.isArray(points) && points.length > 0 && points.length <= POINT_LIMIT &&
  points.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => counter(n) && n <= POINT_MAX))

export function greenhouseGameQueries(db) {
  return [
    db.prepare('SELECT sheet FROM greenhouse_window WHERE id=1'),
    db.prepare('SELECT sheet, stroke_id AS id, role, points FROM greenhouse_strokes WHERE sheet >= (SELECT sheet - 1 FROM greenhouse_window WHERE id=1) ORDER BY seq'),
    db.prepare('SELECT round, revision, cells FROM greenhouse_mosaic WHERE id=1'),
  ]
}

export function greenhouseGameState([window, strokes, mosaic]) {
  const { sheet } = window.results[0]
  const { cells, ...roundInfo } = mosaic.results[0]
  const drawings = strokes.results.map((row) => ({ ...row, points: JSON.parse(row.points) }))
  return {
    window: { sheet, strokes: drawings.filter((row) => row.sheet === sheet), previous: drawings.filter((row) => row.sheet === sheet - 1) },
    mosaic: { ...roundInfo, cells: JSON.parse(cells) },
  }
}

export async function applyGreenhouseGame(db, action, session) {
  if (action.type === 'windowStroke') {
    const { sheet, id, points } = action
    if (!counter(sheet) || typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id) || !validPoints(points)) return invalid()
    const json = JSON.stringify(points)
    const result = await db.prepare(`INSERT OR IGNORE INTO greenhouse_strokes (sheet, stroke_id, role, points)
      SELECT ?, ?, ?, ? WHERE ${active} AND ? = (SELECT sheet FROM greenhouse_window WHERE id=1)
      AND (SELECT COUNT(*) FROM greenhouse_strokes WHERE sheet=?) < ?`)
      .bind(sheet, id, session[1], json, ...session, sheet, sheet, STROKE_LIMIT).run()
    if (!result.meta.changes) {
      const saved = await db.prepare('SELECT role, points FROM greenhouse_strokes WHERE sheet=? AND stroke_id=?').bind(sheet, id).first()
      if (!saved || saved.role !== session[1] || saved.points !== json) return conflict('雾窗已经画满或换过了。')
    }
  } else if (action.type === 'windowNext') {
    if (!counter(action.sheet)) return invalid()
    const result = await db.prepare(`UPDATE greenhouse_window SET sheet=sheet+1
      WHERE id=1 AND sheet=? AND ${active} AND EXISTS (SELECT 1 FROM greenhouse_strokes WHERE sheet=?)`)
      .bind(action.sheet, ...session, action.sheet).run()
    if (!result.meta.changes) return conflict('雾窗还是空的，或对方已经换了一幅。')
  } else if (action.type === 'mosaicSwap') {
    const { from, to, revision } = action
    if (!position(from) || !position(to) || from === to || !counter(revision)) return invalid()
    const a = `$[${from}]`
    const b = `$[${to}]`
    const result = await db.prepare(`UPDATE greenhouse_mosaic
      SET cells=json_replace(cells, ?, json_extract(cells, ?), ?, json_extract(cells, ?)), revision=revision+1
      WHERE id=1 AND revision=? AND ${active}`)
      .bind(a, b, b, a, revision, ...session).run()
    if (!result.meta.changes) return conflict('对方刚动过花盆。看看新摆法，再试一次。')
  } else if (action.type === 'mosaicNext') {
    const { round, revision } = action
    if (!counter(round) || !counter(revision)) return invalid()
    const result = await db.prepare(`UPDATE greenhouse_mosaic SET round=round+1, revision=revision+1, cells=?
      WHERE id=1 AND round=? AND revision=? AND cells=? AND ${active}`)
      .bind(JSON.stringify(MOSAIC_START), round, revision, JSON.stringify(mosaicPattern(round).cells), ...session).run()
    if (!result.meta.changes) return conflict('先拼亮这一盘，或看看对方刚换的新图案。')
  } else return invalid()
  return null
}
