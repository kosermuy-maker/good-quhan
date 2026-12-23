import {createPublicKey, verify} from 'node:crypto'

const roles = ['owner', 'admin']
const emailOf = value => typeof value === 'string' && /^[^@\s]+@[^@\s]+$/.test(value)
  ? value.toLowerCase() : null

// Only this trusted server configuration can assign a signed identity a role.
export function accessRoles(config) {
  const emails = roles.map(role => emailOf(config?.emails?.[role]))
  if (emails.some(email => !email) || new Set(emails).size !== roles.length) return null
  return new Map(roles.map((role, index) => [emails[index], role]))
}

export function validAccessPins(owner, admin) {
  return typeof owner === 'string' && typeof admin === 'string'
    && /^[0-9]{3,12}$/.test(owner) && /^[0-9]{3,12}$/.test(admin) && owner !== admin
}

export function verifyAccessIdentity(token, config, now = Date.now() / 1000) {
  try {
    const {issuer, audience, keys} = config
    const mapping = accessRoles(config)
    if (!mapping || typeof token !== 'string' || !issuer || !audience || !Array.isArray(keys)) return null
    if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) return null
    const [headerText, payloadText, signatureText] = token.split('.')
    const header = JSON.parse(Buffer.from(headerText, 'base64url'))
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return null
    const candidates = keys.filter(key => key.kid === header.kid && key.kty === 'RSA')
    if (candidates.length !== 1) return null
    const key = createPublicKey({key: candidates[0], format: 'jwk'})
    if (!verify('RSA-SHA256', Buffer.from(headerText + '.' + payloadText), key, Buffer.from(signatureText, 'base64url'))) return null
    const claims = JSON.parse(Buffer.from(payloadText, 'base64url'))
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
    if (claims.iss !== issuer || !aud.includes(audience) || claims.type !== 'app'
      || !Number.isFinite(claims.exp) || claims.exp <= now
      || (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now))
      || typeof claims.sub !== 'string' || !claims.sub.trim() || claims.common_name) return null
    const email = emailOf(claims.email)
    const role = mapping.get(email)
    return role ? {email, role, sub: claims.sub} : null
  } catch {
    return null
  }
}

// Never let request headers, or untrusted keys in shared listener bindings,
// become a verified identity. The caller supplies identity only after verification.
export function listenerEnvironment(base, isRoom, identity, store) {
  return {...base, QUHAN_VERIFIED_ACCESS: isRoom ? identity : undefined,
    QUHAN_ACCESS_STORE: isRoom ? store : undefined}
}

export function workerHeaders(headers) {
  const sanitized = new Headers(headers)
  for (const name of Array.from(sanitized.keys())) {
    if (name.startsWith('cf-access-') || name.startsWith('quhan-verified-')) sanitized.delete(name)
  }
  return sanitized
}
