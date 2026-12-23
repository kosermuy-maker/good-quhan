const encoder = new TextEncoder()

export async function digest(value) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export function newStudyToken() {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

function sameText(a, b) {
  return Boolean(a && b && a.length === b.length
    && crypto.subtle.timingSafeEqual(encoder.encode(a), encoder.encode(b)))
}

export function studyCredentials(db, invites, entryCodes) {
  const isToken = (value) => typeof value === 'string' && /^[\w-]{43}$/.test(value)

  async function authenticate(secret) {
    if (!isToken(secret)) return null
    const session = await db.prepare('SELECT role, invite FROM sessions WHERE token=? AND expires>?')
      .bind(await digest(secret), Date.now()).first()
    return session && sameText(invites[session.role], session.invite) ? session.role : null
  }

  async function unlock({ code, invitation, device }) {
    const now = Date.now()
    let binding
    let bindingHash
    if (isToken(invitation)) {
      const invite = await digest(invitation)
      const role = Object.keys(entryCodes).find((name) => sameText(invites[name], invite))
      if (role) binding = { role, invite }
    } else if (isToken(device)) {
      bindingHash = await digest(device)
      binding = await db.prepare('SELECT * FROM bindings WHERE token=?').bind(bindingHash).first()
    }

    if (!binding || !sameText(invites[binding.role], binding.invite)) {
      return { status: 401, error: '请从你的私人邀请链接绑定此浏览器。' }
    }
    if (binding.lockedUntil > now) return { status: 429, error: '输错次数过多，请五分钟后再试。' }
    if (typeof code !== 'string' || !sameText(entryCodes[binding.role], code)) {
      if (bindingHash) {
        await db.prepare(`UPDATE bindings SET
          failures=CASE WHEN lockedUntil>0 THEN 1 ELSE failures+1 END,
          lockedUntil=CASE WHEN lockedUntil=0 AND failures>=4 THEN ? ELSE 0 END
          WHERE token=? AND lockedUntil<=?`).bind(now + 300_000, bindingHash, now).run()
      }
      return { status: 401, error: '此浏览器凭证与入口码不匹配。' }
    }

    const session = newStudyToken()
    const statements = [
      db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
      db.prepare('INSERT INTO sessions VALUES (?, ?, ?, ?)').bind(await digest(session), binding.role, binding.invite, now + 12 * 3_600_000),
    ]
    if (bindingHash) {
      statements.push(db.prepare('UPDATE bindings SET failures=0, lockedUntil=0 WHERE token=?').bind(bindingHash))
    } else {
      device = newStudyToken()
      statements.push(db.prepare('INSERT INTO bindings (token, role, invite) VALUES (?, ?, ?)')
        .bind(await digest(device), binding.role, binding.invite))
    }
    await db.batch(statements)
    return { role: binding.role, device, session }
  }

  return {
    authenticate, unlock,
    async lock(secret) {
      await db.prepare('DELETE FROM sessions WHERE token=?').bind(await digest(secret)).run()
    },
  }
}
