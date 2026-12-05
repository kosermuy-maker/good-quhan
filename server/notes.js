import { NOTE_LENGTH } from '../src/utils/notes.js'

const permissionError = { status: 403, error: '此账号没有执行这项操作的权限。' }
const lockError = { status: 401, error: '书房已锁定，请重新输入入口码。' }
const activeSession = 'EXISTS (SELECT 1 FROM sessions WHERE token=? AND expires>?)'

export const notebookPageSize = 30
export const noteJson = `json_object(
  'id', n.id, 'sequence', n.sequence, 'body', n.body, 'sentAt', n.sent_at,
  'author', COALESCE(d.author, 'admin'),
  'atLamp', EXISTS (SELECT 1 FROM study_lamp_notes WHERE note_id=n.id),
  'replyTo', d.reply_to, 'replyExcerpt', substr(parent.body, 1, 80)
)`
export const noteJoins = `LEFT JOIN study_note_details AS d ON d.note_id=n.id
  LEFT JOIN study_notes AS parent ON parent.id=d.reply_to`

export function studyNotes(db) {
  async function send(role, action, requestId, sessionHash) {
    const body = typeof action.body === 'string' ? action.body.trim() : ''
    if (!body || body.includes('\0') || [...body].length > NOTE_LENGTH) {
      return { status: 400, error: `请输入 1～${NOTE_LENGTH} 字的留言。` }
    }

    if (action.atLamp !== undefined && typeof action.atLamp !== 'boolean') {
      return { status: 400, error: '请选择留言位置。' }
    }
    const atLamp = action.atLamp === true
    if (atLamp && role !== 'admin') return permissionError
    const replyTo = action.replyTo ?? null
    if (replyTo !== null && (typeof replyTo !== 'string' || !replyTo || replyTo.length > 64)) {
      return { status: 400, error: '请选择要回复的留言。' }
    }
    const id = crypto.randomUUID()
    const now = Date.now()
    // Bump the existing sync revision only if this transaction inserted the note.
    const [, , , , lookup] = await db.batch([
      db.prepare(`INSERT INTO study_notes (id, request_id, body, sent_at)
        SELECT ?, ?, ?, ? WHERE ${activeSession}
        AND (? IS NULL OR EXISTS (SELECT 1 FROM study_notes WHERE id=?))
        ON CONFLICT(request_id) DO NOTHING`).bind(id, requestId, body, now, sessionHash, now, replyTo, replyTo),
      db.prepare('INSERT INTO study_note_details (note_id, author, reply_to) SELECT id, ?, ? FROM study_notes WHERE id=?')
        .bind(role, replyTo, id),
      db.prepare('INSERT INTO study_lamp_notes (note_id) SELECT id FROM study_notes WHERE id=? AND ?')
        .bind(id, Number(atLamp)),
      db.prepare(`UPDATE journal SET revision=revision+1 WHERE id=1
        AND EXISTS (SELECT 1 FROM study_notes WHERE id=?)`).bind(id),
      db.prepare(`SELECT ${activeSession} AS authorized,
        (SELECT ${noteJson} FROM study_notes AS n ${noteJoins} WHERE n.request_id=?) AS note`)
        .bind(sessionHash, now, requestId),
    ])
    const { authorized, note: saved } = lookup.results[0]
    if (!authorized) return lockError
    if (!saved) return { status: 404, error: '没有找到要回复的留言。' }
    const note = JSON.parse(saved)
    if (note.author !== role || note.body !== body || Boolean(note.atLamp) !== atLamp || note.replyTo !== replyTo) {
      return { status: 409, error: '请求编号已被使用。' }
    }
    return { noteId: note.id }
  }

  async function markRead(role, action, sessionHash) {
    const table = role === 'admin' ? 'study_admin_notes_read' : 'study_notes_read'
    if (typeof action.id !== 'string' || action.id.length > 64 || !action.id) {
      return { status: 400, error: '请选择要查看的留言。' }
    }
    const writeId = crypto.randomUUID()
    const now = Date.now()
    const [, , lookup] = await db.batch([
      db.prepare(`INSERT INTO ${table} (id, sequence, write_id)
        SELECT 1, n.sequence, ? FROM study_notes AS n ${noteJoins}
        WHERE n.id=? AND COALESCE(d.author, 'admin')<>? AND ${activeSession}
        ON CONFLICT(id) DO UPDATE SET sequence=excluded.sequence, write_id=excluded.write_id
        WHERE excluded.sequence > ${table}.sequence`).bind(writeId, action.id, role, sessionHash, now),
      db.prepare(`UPDATE journal SET revision=revision+1 WHERE id=1
        AND EXISTS (SELECT 1 FROM ${table} WHERE write_id=?)`).bind(writeId),
      db.prepare(`SELECT EXISTS (SELECT 1 FROM study_notes WHERE id=?) AS found, ${activeSession} AS authorized`)
        .bind(action.id, sessionHash, now),
    ])
    const { found, authorized } = lookup.results[0]
    if (!authorized) return lockError
    if (!found) return { status: 404, error: '没有找到这条留言。' }
    return {}
  }

  async function older(before) {
    if (!Number.isSafeInteger(before) || before < 1) return { status: 400, error: '无效的笔记本页码。' }
    const { results } = await db.prepare(`SELECT ${noteJson} AS note FROM study_notes AS n ${noteJoins}
      WHERE n.sequence<? ORDER BY n.sequence DESC LIMIT ?`).bind(before, notebookPageSize + 1).all()
    return { notes: results.slice(0, notebookPageSize).map(({ note }) => JSON.parse(note)), hasOlderNotes: results.length > notebookPageSize }
  }

  return { send, markRead, older }
}
