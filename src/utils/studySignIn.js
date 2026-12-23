const roleAllowed = role => role === 'owner' || role === 'admin'
export function signInIdentity(data, allowLegacy = false) {
  if (data.mode === 'access' && roleAllowed(data.role)) return { mode: 'access', role: data.role }
  if (data.mode === 'invite') return { mode: 'invite' }
  if (allowLegacy && data.status === 404 && data.json === true) return { mode: 'invite' }
  return null
}
export function unlockBody(identity, code, invitation, device) {
  if (identity?.mode === 'access' && typeof code === 'string') return { code }
  if (identity?.mode === 'invite' && typeof code === 'string') {
    return { code, ...(invitation ? { invitation } : { device }) }
  }
  throw new Error('Identity not confirmed')
}
export function validSignIn(identity, result) {
  if (result.status || result.error || !roleAllowed(result.role) || typeof result.session !== 'string'
    || !/^[\w-]{43}$/.test(result.session) || !result.state || typeof result.state !== 'object') return false
  if (identity?.mode === 'access') return identity.role === result.role
  return identity?.mode === 'invite' && typeof result.device === 'string' && /^[\w-]{43}$/.test(result.device)
}
export function allowLegacyIdentityFallback(api) {
  try { return /^https?:\/\/(localhost|127\.0\.0\.1)(?::[0-9]+)?(?:\/|$)/.test(new URL(api).href) } catch { return false }
}
export function cooldownSeconds(result) {
  if (result.status !== 429) return 0
  const seconds = Number(result.retryAfter)
  return Number.isFinite(seconds) && seconds > 0 && seconds <= 900 ? Math.ceil(seconds) : 300
}
