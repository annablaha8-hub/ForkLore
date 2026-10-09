import { useState } from 'react'
import { AuthContext } from './context'

// This is the authentication provider component that manages the user state and provides
// it to the rest of the app via context.  
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)

  return (
    <AuthContext.Provider value={{ user, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}
