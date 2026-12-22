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

  async function schedule(role, action, requestId, sessionHash) {
    const now = Date.now()
    const cancel = action.type === 'cancelNote'
    const body = typeof action.body === 'string' ? action.body.trim() : ''
    if (cancel) {
      if (typeof action.id !== 'string') return {status:400,error:'请选择要撤回的信。'}
    } else {
      if (action.atLamp && role !== 'admin') return permissionError
      if (!body || body.includes('\0') || [...body].length > NOTE_LENGTH ||
        !Number.isSafeInteger(action.at) || action.at <= now || action.at > now + 366 * 86400000) {
        return {status:400,error:'请填写信件，选择未来一年内的北京时间。'}
      }
    }
    const change = cancel
      ? db.prepare(`UPDATE future_letters SET body=NULL WHERE author=? AND id=? AND deliver_at>?
          AND body IS NOT NULL AND ${activeSession}`).bind(role,action.id,now,sessionHash,now)
      : db.prepare(`INSERT OR IGNORE INTO future_letters(id,author,request_id,body,deliver_at,lamp)
          SELECT ?,?,?,?,?,? WHERE ${activeSession} AND
          (SELECT count(*) FROM future_letters WHERE author=? AND body IS NOT NULL)<8`)
        .bind(crypto.randomUUID(),role,requestId,body,action.at,Number(Boolean(action.atLamp)),sessionHash,now,role)
    const [, , check] = await db.batch([
      change,
      db.prepare('UPDATE journal SET revision=revision+1 WHERE id=1 AND changes()>0'),
      db.prepare(`SELECT ${activeSession} AS valid, EXISTS(SELECT 1 FROM future_letters WHERE author=?
        AND body IS NULL AND id=? AND deliver_at>?) AS cancelled,
        EXISTS(SELECT 1 FROM future_letters WHERE author=? AND request_id=? AND body=? AND deliver_at=? AND lamp=?) AS saved`)
        .bind(sessionHash,now,role,cancel?action.id:'',now,role,requestId,body,cancel?0:action.at,Number(Boolean(action.atLamp))),
    ])
    const {valid,cancelled,saved}=check.results[0]
    if (!valid) return lockError
    if (cancel ? cancelled : saved) return {}
    return {status:409,error:cancel?'无法撤回，请检查投递时间。':'最多预约八封信，请检查待寄列表。'}
  }

  // Assign a notebook sequence only at delivery. The receiver cannot infer
  // future text via replies, unread counts, the lamp, or wall references.
  async function publish() {
    const now = Date.now()
    const due = 'body IS NOT NULL AND deliver_at<=?'
    await db.batch([
      db.prepare(`INSERT INTO study_notes(id,request_id,body,sent_at)
        SELECT id,'future:'||hex(randomblob(40)),body,deliver_at FROM future_letters WHERE ${due} ORDER BY deliver_at,id`).bind(now),
      db.prepare(`INSERT INTO study_note_details(note_id,author) SELECT id,author FROM future_letters WHERE ${due}`).bind(now),
      db.prepare(`INSERT INTO study_lamp_notes(note_id) SELECT id FROM future_letters WHERE lamp=1 AND ${due}`).bind(now),
      db.prepare(`UPDATE future_letters SET body=NULL WHERE ${due}`).bind(now),
      db.prepare('UPDATE journal SET revision=revision+1 WHERE id=1 AND changes()>0'),
    ])
  }

  return { send, markRead, older, schedule, publish }
}
