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
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    })
    const data = await response.json()
    return response.ok ? data : { status: response.status, error: data.error || '请求未完成。' }
  } catch {
    return { status: 0, error: '暂时连不上书房，请稍后再试。' }
  }
}
