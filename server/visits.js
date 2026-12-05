import { DECOR_ITEMS } from '../src/data/decor.js'
import { VISIT_CUP_DURATION, VISIT_CUP_LENGTH, VISIT_EFFECT_DURATION, VISIT_EMOJI_COOLDOWN, VISIT_EMOJIS, VISIT_LEASE, VISIT_WAVE_DURATION } from '../src/utils/visits.js'

const validId = (value) => typeof value === 'string' && /^[a-f0-9-]{36}$/i.test(value)
const expired = { status: 409, error: '这次探望已结束，请重新进入。' }
const currentSession = "EXISTS (SELECT 1 FROM sessions WHERE token=? AND role='admin' AND expires>?)"

export function studyVisits(db) {
  async function snapshot(role) {
    const now = Date.now()
    const row = await db.prepare(`SELECT
      (SELECT MAX(MIN(v.expires_at, s.expires)) FROM study_visits AS v JOIN sessions AS s ON s.token=v.session_token
        WHERE v.closed=0 AND v.expires_at>? AND s.expires>?) AS activeUntil,
      (SELECT MAX(v.waved_at) FROM study_visits AS v JOIN sessions AS s ON s.token=v.session_token
        WHERE v.closed=0 AND v.expires_at>? AND s.expires>? AND v.waved_at>?) AS waveAt,
      (SELECT sent_at FROM study_visit_effects WHERE kind='arrival' AND sent_at>?) AS arrivalAt,
      (SELECT json_object('emoji', emoji, 'sentAt', sent_at) FROM study_visit_effects
        WHERE kind='emoji' AND sent_at>?) AS reaction,
      (SELECT json_object('message', message, 'leftAt', left_at)
        FROM study_visit_cup WHERE left_at>? ORDER BY sequence DESC LIMIT 1) AS cup,
      (SELECT json_extract(data, '$.state.decor.equipped') FROM journal WHERE id=1 AND ?='admin') AS equipped`)
      .bind(now, now, now, now, now - VISIT_WAVE_DURATION, now - VISIT_EFFECT_DURATION, now - VISIT_EFFECT_DURATION, now - VISIT_CUP_DURATION, role).first()
    const cup = JSON.parse(row.cup)
    const visit = {
      activeUntil: row.activeUntil,
      waveUntil: row.waveAt ? row.waveAt + VISIT_WAVE_DURATION : null,
      cup: cup ? { ...cup, expiresAt: cup.leftAt + VISIT_CUP_DURATION } : null,
      serverTime: now,
      arrivalAt: row.arrivalAt,
      reaction: JSON.parse(row.reaction),
    }
    if (role !== 'admin') return visit
    const equipped = JSON.parse(row.equipped) ?? {}
    visit.equipped = Object.fromEntries(DECOR_ITEMS.filter(({ slot, id }) => equipped[slot] === id).map(({ slot, id }) => [slot, id]))
    return visit
  }

  async function update(action, sessionHash) {
    const { type, id, requestId } = action
    if (!validId(id)) return { status: 400, error: '无效的探望编号。' }
    const now = Date.now()
    if (type === 'enter' || type === 'leave') {
      const closed = Number(type === 'leave')
      const [, write] = await db.batch([
        db.prepare(`INSERT INTO study_visit_effects (kind, visit_id, sent_at)
          SELECT 'arrival', ?, ? WHERE ?=0 AND ${currentSession}
          AND NOT EXISTS (SELECT 1 FROM study_visits WHERE id=?)
          ON CONFLICT(kind) DO UPDATE SET visit_id=excluded.visit_id, sent_at=excluded.sent_at
          WHERE excluded.sent_at >= study_visit_effects.sent_at`)
          .bind(id, now, closed, sessionHash, now, id),
        db.prepare(`INSERT INTO study_visits (id, session_token, expires_at, closed)
          SELECT ?, ?, ?, ? WHERE ${currentSession}
          ON CONFLICT(id) DO UPDATE SET expires_at=excluded.expires_at, closed=excluded.closed
          WHERE study_visits.session_token=excluded.session_token AND study_visits.closed=0`)
          .bind(id, sessionHash, closed ? now : now + VISIT_LEASE, closed, sessionHash, now),
        db.prepare('DELETE FROM study_visits WHERE expires_at<?').bind(now - VISIT_CUP_DURATION),
      ])
      return !closed && !write.meta.changes ? expired : await snapshot('admin')
    }
    const activeVisit = `EXISTS (SELECT 1 FROM study_visits WHERE id=? AND session_token=? AND closed=0 AND expires_at>?)
      AND ${currentSession}`
    const bindings = [id, sessionHash, now, sessionHash, now]
    if (type === 'wave' || type === 'emoji') {
      const emoji = type === 'wave' ? '👋' : action.emoji
      if (!VISIT_EMOJIS.some(([value]) => value === emoji)) return { status: 400, error: '请选择书房表情。' }
      const [result, active] = await db.batch([
        db.prepare(`INSERT INTO study_visit_effects (kind, visit_id, emoji, sent_at)
          SELECT 'emoji', ?, ?, ? WHERE ${activeVisit}
          ON CONFLICT(kind) DO UPDATE SET visit_id=excluded.visit_id, emoji=excluded.emoji, sent_at=excluded.sent_at
          WHERE study_visit_effects.sent_at<=?`).bind(id, emoji, now, ...bindings, now - VISIT_EMOJI_COOLDOWN),
        db.prepare(`SELECT 1 WHERE ${activeVisit}`).bind(...bindings),
      ])
      if (!active.results.length) return expired
      if (!result.meta.changes) return { status: 429, error: '每 10 秒可以送一个小表情。' }
      if (type === 'wave') {
        await db.prepare(`UPDATE study_visits SET waved_at=? WHERE id=? AND ${activeVisit}`)
          .bind(now, id, ...bindings).run()
      }
      return snapshot('admin')
    }
    if (type === 'cup') {
      const message = typeof action.message === 'string' ? action.message.trim() : null
      if (message === null || [...message].length > VISIT_CUP_LENGTH || /[\r\n\0]/.test(message) || !validId(requestId)) {
        return { status: 400, error: `短话最多 ${VISIT_CUP_LENGTH} 字，请写在一行。` }
      }
      const [write, receipt] = await db.batch([
        db.prepare(`INSERT INTO study_visit_cup (request_id, message, left_at)
          SELECT ?, ?, ? WHERE ${activeVisit}
          ON CONFLICT(request_id) DO NOTHING`).bind(requestId, message, now, ...bindings),
        db.prepare('SELECT request_id AS id, message FROM study_visit_cup WHERE request_id=?').bind(requestId),
      ])
      const saved = receipt.results[0]
      if (saved?.id === requestId && saved.message !== message) return { status: 409, error: '请重新留下马克杯。' }
      return write.meta.changes || saved?.id === requestId ? await snapshot('admin') : expired
    }
    return { status: 400, error: '无效的探望操作。' }
  }

  return { snapshot, update }
}
