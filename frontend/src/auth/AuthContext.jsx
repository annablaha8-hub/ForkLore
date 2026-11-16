import { useState } from 'react'
import { AuthContext } from './context'
import { setAccessToken } from './accessToken'

// Provides the signed-in user to the app and keeps the API's access-token store in sync.
export function AuthProvider({ children }) {
  const [user, setUserState] = useState(null)

  // Update the module-level token used by API calls; this token is not persisted across reloads.
  // Profile updates that omit a token retain the current session's token.
  const setUser = (nextUser) => {
    let updatedUser = typeof nextUser === 'function' ? nextUser(user) : nextUser
    if (updatedUser && user?.accessToken && !updatedUser.accessToken) {
      updatedUser = { ...updatedUser, accessToken: user.accessToken }
    }
    setAccessToken(updatedUser?.accessToken ?? null)
    setUserState(updatedUser)
  }

  return (
    <AuthContext.Provider value={{ user, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}
