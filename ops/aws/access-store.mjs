import { DatabaseSync } from 'node:sqlite'
import { createHash, timingSafeEqual } from 'node:crypto'

const LIMIT = 5, COOLDOWN = 5 * 60 * 1000
const hash = value => createHash('sha256').update(value).digest()

// Only two configured, verified email identities may reach the limiter.
// No device identifier, browser credential, cookie, email, or PIN is persisted.
// SQLite's write transaction serializes the check and update across concurrent requests.
export function openAccessStore(filename, clock = Date.now) {
  const db = new DatabaseSync(filename)
  db.exec(`PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA trusted_schema=OFF;
    CREATE TABLE IF NOT EXISTS attempts (subject TEXT PRIMARY KEY, failures INTEGER NOT NULL, until_ms INTEGER NOT NULL);`)
  const get = db.prepare('SELECT failures,until_ms FROM attempts WHERE subject=?')
  const save = db.prepare('INSERT INTO attempts VALUES(?,?,?) ON CONFLICT(subject) DO UPDATE SET failures=excluded.failures,until_ms=excluded.until_ms')
  const clear = db.prepare('DELETE FROM attempts WHERE subject=?')
  const limited = seconds => ({status:429,retryAfter:seconds,error:'入口码尝试次数过多，请稍后再试。'})
  function checkPin(identity,code,expected) {
    if(!identity?.email || !identity.sub || !['owner','admin'].includes(identity.role) || typeof expected!=='string' || !expected)throw Error('Access PIN/identity is not configured')
    const subject=hash(identity.email).toString('hex'),now=clock()
    const denied={status:401,error:'请输入该角色的正确入口码。'}
    db.exec('BEGIN IMMEDIATE')
    try {
      const attempt=get.get(subject)
      let result
      if(attempt?.until_ms>now)result=limited(Math.ceil((attempt.until_ms-now)/1000))
      else if(code===undefined)result=denied
      else if(typeof code!=='string' || code.length>128 || !timingSafeEqual(hash(expected),hash(code))){
        const failures=(attempt && !attempt.until_ms ? attempt.failures : 0)+1
        const until=failures>=LIMIT ? now+COOLDOWN : 0
        save.run(subject,failures,until)
        result=until ? limited(Math.ceil(COOLDOWN/1000)) : denied
      }else{
        clear.run(subject)
        result={ok:true}
      }
      db.exec('COMMIT')
      return result
    }catch(error){db.exec('ROLLBACK');throw error}
  }
  return {checkPin,close(){db.close()}}
}
