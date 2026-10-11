import { useContext } from 'react'
import { AuthContext } from './context'

// This is a custom hook that provides access to the authentication context
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.')
  }
  return context
}
