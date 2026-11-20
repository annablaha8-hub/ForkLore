let accessToken = null

export const SESSION_STORAGE_KEY = 'forklore-auth-session'
export const SESSION_EXPIRED_EVENT = 'forklore:session-expired'

export function setAccessToken(token) {
  accessToken = token
}

export function getAccessToken() {
  return accessToken
}

export function expireSession() {
  accessToken = null
  localStorage.removeItem(SESSION_STORAGE_KEY)
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
}
