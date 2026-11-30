import { useEffect, useState } from 'react'
import { AuthContext } from './context'
import {
  SESSION_EXPIRED_EVENT,
  SESSION_STORAGE_KEY,
  setAccessToken,
} from './accessToken'

/*
 * Checks if the given user object represents a valid authenticated session.
 */
function isValidSession(user) {
  return user
    && user.id != null
    && typeof user.username === 'string'
    && typeof user.accessToken === 'string'
    && user.accessToken.length > 0
}

/*
 * Loads the persisted user session from localStorage, if any.
 * Returns null if no valid session is found.
 */
function loadStoredUser() {
  const storedSession = localStorage.getItem(SESSION_STORAGE_KEY)
  if (!storedSession) {
    return null
  }

  let user
  try {
    user = JSON.parse(storedSession)
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error
    }
    localStorage.removeItem(SESSION_STORAGE_KEY)
    return null
  }

  if (!isValidSession(user)) {
    localStorage.removeItem(SESSION_STORAGE_KEY)
    return null
  }

  return { id: user.id, username: user.username, accessToken: user.accessToken }
}

// This is the authentication provider component that manages the user state and provides
// it to the rest of the app via context.  
export function AuthProvider({ children }) {
  const [user, setUserState] = useState(() => {
    const storedUser = loadStoredUser()
    setAccessToken(storedUser?.accessToken ?? null)
    return storedUser
  })

  useEffect(() => {
    const handleSessionExpired = () => {
      setAccessToken(null)
      localStorage.removeItem(SESSION_STORAGE_KEY)
      setUserState(null)
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired)
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired)
  }, [])

  // Keep the API token and persisted session in sync with auth state.
  const setUser = (nextUser) => {
    let updatedUser = typeof nextUser === 'function' ? nextUser(user) : nextUser
    if (updatedUser && user?.accessToken && !updatedUser.accessToken) {
      updatedUser = { ...updatedUser, accessToken: user.accessToken }
    }
    setAccessToken(updatedUser?.accessToken ?? null)
    if (isValidSession(updatedUser)) {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
        id: updatedUser.id,
        username: updatedUser.username,
        accessToken: updatedUser.accessToken,
      }))
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY)
    }
    setUserState(updatedUser)
  }

  return (
    <AuthContext.Provider value={{ user, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}
