import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

import { AuthProvider } from './AuthContext'
import { getAccessToken, setAccessToken } from './accessToken'
import { useAuth } from './useAuth'
import { getStories } from '../services/api'

// A simple component that displays the current user and allows updating it
function AuthStateProbe() {
  const { user, setUser } = useAuth()

  return (
    <>
      <p>{user ? `Welcome ${user.username}` : 'Logged out'}</p>
      <button onClick={() => setUser({ id: 7, username: 'alice-updated' })}>
        Update profile
      </button>
    </>
  )
}
// Clear localStorage and reset the access token after each test
afterEach(() => {
  localStorage.clear()
  setAccessToken(null)
  vi.unstubAllGlobals()
})

// Tests for the AuthProvider and its interaction with localStorage and access token
test('restores a persisted session and keeps it synchronized with auth state', () => {
  localStorage.setItem('forklore-auth-session', JSON.stringify({
    id: 7,
    username: 'alice',
    accessToken: 'test-token',
    unusedField: 'not persisted',
  }))

  const { unmount } = render(
    <AuthProvider>
      <AuthStateProbe />
    </AuthProvider>,
  )

  expect(screen.getByText('Welcome alice')).toBeInTheDocument()
  expect(getAccessToken()).toBe('test-token')

  fireEvent.click(screen.getByRole('button', { name: /update profile/i }))
  expect(screen.getByText('Welcome alice-updated')).toBeInTheDocument()
  expect(JSON.parse(localStorage.getItem('forklore-auth-session'))).toEqual({
    id: 7,
    username: 'alice-updated',
    accessToken: 'test-token',
  })

  unmount()
  setAccessToken(null)
  render(
    <AuthProvider>
      <AuthStateProbe />
    </AuthProvider>,
  )

  expect(screen.getByText('Welcome alice-updated')).toBeInTheDocument()
  expect(getAccessToken()).toBe('test-token')
})

test('discards malformed stored session data', () => {
  localStorage.setItem('forklore-auth-session', '{invalid json')

  render(
    <AuthProvider>
      <AuthStateProbe />
    </AuthProvider>,
  )

  expect(screen.getByText('Logged out')).toBeInTheDocument()
  expect(localStorage.getItem('forklore-auth-session')).toBeNull()
  expect(getAccessToken()).toBeNull()
})

test('clears the active session when an authenticated request is unauthorized', async () => {
  localStorage.setItem('forklore-auth-session', JSON.stringify({
    id: 7,
    username: 'alice',
    accessToken: 'expired-token',
  }))
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }))

  render(
    <AuthProvider>
      <AuthStateProbe />
    </AuthProvider>,
  )

  expect(screen.getByText('Welcome alice')).toBeInTheDocument()
  await expect(getStories(7)).rejects.toThrow('Request failed with status 401.')

  expect(await screen.findByText('Logged out')).toBeInTheDocument()
  expect(localStorage.getItem('forklore-auth-session')).toBeNull()
  expect(getAccessToken()).toBeNull()
})
