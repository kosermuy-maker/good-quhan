export const sharedApi = import.meta.env.VITE_QUHAN_API_URL?.replace(/\/$/, '')
export const DEVICE_KEY = 'quhan_shared_device'

export function readInvitation() {
  if (!sharedApi) return null
  const params = new URLSearchParams(location.hash.slice(1))
  if (!params.has('invite')) return null
  const invitation = params.get('invite')
  history.replaceState(history.state, '', location.pathname + location.search)
  return invitation
}

export async function studyRequest(path, { session, body, method = body ? 'POST' : 'GET', keepalive = false } = {}) {
  try {
    const response = await fetch(sharedApi + path, {
      method,
      keepalive,
      headers: {
        ...(session ? { Authorization: `Bearer ${session}` } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    })
    let data
    try { data = await response.json() } catch {
      // Access can reject before returning JSON. This is never a legacy-mode signal.
      return response.ok
        ? { status: 0, error: '服务器返回了无效响应，请刷新后重试。' }
        : { status: response.status, authDenied: response.status === 401 || response.status === 403, error: '请求未完成，请确认邮箱登录后重试。' }
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return { status: 0, error: '服务器返回了无效响应。' }
    return response.ok ? data : { status: response.status, error: data.error || '操作未完成。', retryAfter: data.retryAfter ?? data.retryAfterSeconds ?? response.headers.get('Retry-After'), json: true }
  } catch {
    return { status: 0, error: '暂时连不上书房，请稍后再试。' }
  }
}
