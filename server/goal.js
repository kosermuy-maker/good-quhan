import { getTodayStr } from '../src/utils/storage.js'
import { STUDY_ZONE } from '../src/utils/studyClock.js'
import { digest } from './credentials.js'

export async function saveGoal(db, role, action, requestId, sessionHash) {
  if (role !== 'owner') return { status: 403, error: '只有书房主人可以保存目标。' }
  if (typeof action.body !== 'string' || [...action.body].length > 300 || action.body.includes('\0')) {
    return { status: 400, error: '目标最多 300 字。' }
  }
  const body = action.body.trim()
  const now = Date.now()
  const tomorrow = new Date(getTodayStr(new Date(now), STUDY_ZONE) + 'T00:00:00Z')
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1)
  const targetDate = tomorrow.toISOString().slice(0, 10)
  const payload = await digest(JSON.stringify({ type: action.type, body }))
  const receipt = JSON.stringify({ writeId: crypto.randomUUID() })
  const [, , , lookup] = await db.batch([
    db.prepare(`INSERT INTO requests (role,id,payload,result)
      SELECT 'owner',?,?,? WHERE EXISTS (SELECT 1 FROM sessions WHERE token=? AND expires>?)
      ON CONFLICT(role,id) DO NOTHING`).bind(requestId, payload, receipt, sessionHash, now),
    db.prepare(`INSERT INTO study_goal (id,body,target_date,write_id)
      SELECT 1,?,?,? WHERE EXISTS (SELECT 1 FROM requests WHERE role='owner' AND id=? AND result=?)
      ON CONFLICT(id) DO UPDATE SET body=excluded.body,target_date=excluded.target_date,write_id=excluded.write_id`)
      .bind(body, targetDate, receipt, requestId, receipt),
    db.prepare('UPDATE journal SET revision=revision+1 WHERE id=1 AND EXISTS (SELECT 1 FROM study_goal WHERE write_id=?)').bind(receipt),
    db.prepare(`SELECT payload FROM requests WHERE role='owner' AND id=?
      AND EXISTS (SELECT 1 FROM sessions WHERE token=? AND expires>?)`).bind(requestId, sessionHash, now),
  ])
  const saved = lookup.results[0]
  if (!saved) return { status: 401, error: '书房已锁定，请重新进入。' }
  if (saved.payload !== payload) return { status: 409, error: '请求编号已被使用。' }
  return {}
}
