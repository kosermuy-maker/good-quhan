import { digest, newStudyToken } from './credentials.js'

export const ACCESS_SESSION_TTL = 4 * 3_600_000
// These sessions share the business SQL table so the existing atomic write guards
// continue to work, but their marker can never equal a legacy invite SHA-256 hex.
export function accessCredentials(env, codes, headers) {
  const identity=env.QUHAN_VERIFIED_ACCESS
  const store=env.QUHAN_ACCESS_STORE,db=env.STUDY_DB
  if(!store || !identity?.sub || !identity.email || !['owner','admin'].includes(identity.role))throw Error('Access identity unavailable')
  const marker=async()=> 'access:v1:'+await digest(JSON.stringify([identity.email,identity.sub,identity.role]))
  return {
    async unlock(body) {
      if(Object.keys(body).some(k=>k!=='code')) return {status:400,error:'仅需提供入口码。'}
      const attempt=store.checkPin(identity,body.code,codes[identity.role])
      if(!attempt.ok){
        if(attempt.retryAfter)headers.set('Retry-After',String(attempt.retryAfter))
        return attempt
      }
      const now=Date.now(), session=newStudyToken(), scope=await marker()
      await db.batch([
        db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
        db.prepare('INSERT INTO sessions (token,role,invite,expires) VALUES (?,?,?,?)')
          .bind(await digest(session),identity.role,scope,now+ACCESS_SESSION_TTL),
        db.prepare('DELETE FROM sessions WHERE role=? AND invite=? AND token NOT IN (SELECT token FROM sessions WHERE role=? AND invite=? ORDER BY rowid DESC LIMIT 16)')
          .bind(identity.role,scope,identity.role,scope),
      ])
      return {role:identity.role,session}
    },
    async authenticate(secret) {
      if(typeof secret!=='string' || !/^[\w-]{43}$/.test(secret))return null
      const result=await db.prepare('SELECT 1 AS ok FROM sessions WHERE token=? AND role=? AND invite=? AND expires>?')
        .bind(await digest(secret),identity.role,await marker(),Date.now()).first()
      return result?.ok ? identity.role : null
    },
    async lock(secret) {
      if(typeof secret!=='string' || !/^[\w-]{43}$/.test(secret))return
      await db.prepare('DELETE FROM sessions WHERE token=? AND role=? AND invite=?')
        .bind(await digest(secret),identity.role,await marker()).run()
    },
  }
}
