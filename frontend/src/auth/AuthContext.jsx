import { useState } from 'react'
import { AuthContext } from './context'
import { setAccessToken } from './accessToken'

// This is the authentication provider component that manages the user state and provides
// it to the rest of the app via context.  
export function AuthProvider({ children }) {
  const [user, setUserState] = useState(null)

  // This function updates the user state and also updates the access token in local storage if
  // the new user has one. If the new user does not have an access token, it keeps the old one.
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
