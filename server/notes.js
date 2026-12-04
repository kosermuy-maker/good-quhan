import { NOTE_LENGTH } from '../src/utils/notes.js'

const permissionError = { status: 403, error: '此账号没有执行这项操作的权限。' }
const lockError = { status: 401, error: '书房已锁定，请重新输入入口码。' }
const activeSession = 'EXISTS (SELECT 1 FROM sessions WHERE token=? AND expires>?)'

export function studyNotes(db) {
  async function send(role, action, requestId, sessionHash) {
    if (role !== 'admin') return permissionError
    const body = typeof action.body === 'string' ? action.body.trim() : ''
    if (!body || body.includes('\0') || [...body].length > NOTE_LENGTH) {
      return { status: 400, error: `请输入 1～${NOTE_LENGTH} 字的留言。` }
    }

    if (action.atLamp !== undefined && typeof action.atLamp !== 'boolean') {
      return { status: 400, error: '请选择留言位置。' }
    }
    const atLamp = action.atLamp === true
    const id = crypto.randomUUID()
    const now = Date.now()
    // Bump the existing sync revision only if this transaction inserted the note.
    const [, , , lookup] = await db.batch([
      db.prepare(`INSERT INTO study_notes (id, request_id, body, sent_at)
        SELECT ?, ?, ?, ? WHERE ${activeSession}
        ON CONFLICT(request_id) DO NOTHING`).bind(id, requestId, body, now, sessionHash, now),
      db.prepare('INSERT INTO study_lamp_notes (note_id) SELECT id FROM study_notes WHERE id=? AND ?')
        .bind(id, Number(atLamp)),
      db.prepare(`UPDATE journal SET revision=revision+1 WHERE id=1
        AND EXISTS (SELECT 1 FROM study_notes WHERE id=?)`).bind(id),
      db.prepare(`SELECT id, body, EXISTS (SELECT 1 FROM study_lamp_notes WHERE note_id=study_notes.id) AS atLamp FROM study_notes WHERE request_id=? AND ${activeSession}`)
        .bind(requestId, sessionHash, now),
    ])
    const note = lookup.results[0]
    if (!note) return lockError
    if (note.body !== body || Boolean(note.atLamp) !== atLamp) return { status: 409, error: '请求编号已被使用。' }
    return { noteId: note.id }
  }

  async function markRead(role, action, sessionHash) {
    if (role !== 'owner') return permissionError
    if (typeof action.id !== 'string' || action.id.length > 64 || !action.id) {
      return { status: 400, error: '请选择要查看的留言。' }
    }
    const writeId = crypto.randomUUID()
    const now = Date.now()
    const [, , lookup] = await db.batch([
      db.prepare(`INSERT INTO study_notes_read (id, sequence, write_id)
        SELECT 1, sequence, ? FROM study_notes WHERE id=? AND ${activeSession}
        ON CONFLICT(id) DO UPDATE SET sequence=excluded.sequence, write_id=excluded.write_id
        WHERE excluded.sequence > study_notes_read.sequence`).bind(writeId, action.id, sessionHash, now),
      db.prepare(`UPDATE journal SET revision=revision+1 WHERE id=1
        AND EXISTS (SELECT 1 FROM study_notes_read WHERE write_id=?)`).bind(writeId),
      db.prepare(`SELECT EXISTS (SELECT 1 FROM study_notes WHERE id=?) AS found, ${activeSession} AS authorized`)
        .bind(action.id, sessionHash, now),
    ])
    const { found, authorized } = lookup.results[0]
    if (!authorized) return lockError
    if (!found) return { status: 404, error: '没有找到这条留言。' }
    return {}
  }

  return { send, markRead }
}
