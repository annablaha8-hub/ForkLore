import { fireEvent, render, screen } from '@testing-library/react'
import App from './App'
import { afterEach, beforeEach, test, expect, vi } from 'vitest'
import { getAccessToken, setAccessToken } from './auth/accessToken'

// BrowserRouter reads the jsdom URL, so start every test on the home page
beforeEach(() => {
  window.history.pushState({}, '', '/')
  localStorage.clear()
  setAccessToken(null)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

// Tests for the main App component, currently checking the logged-out home page renders
test('renders the app', () => {
  render(<App />)

  expect(screen.getByRole('heading', { name: /welcome to forklore/i })).toBeInTheDocument()
})

// Test for the create account button on the home page
test('opens the sign up page from the home page', () => {
  render(<App />)

  fireEvent.click(screen.getByRole('link', { name: /create account/i }))

  expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument()
})

// The navigation bar is hidden while logged out
test('hides the navigation bar when logged out', () => {
  render(<App />)

  expect(screen.queryByRole('button', { name: /open account menu/i })).not.toBeInTheDocument()
})

// Test for navigating to the login page from the home page, which also has no navigation bar
test('opens the login page from the home page', () => {
  render(<App />)

  fireEvent.click(screen.getByRole('link', { name: /log in/i }))

  expect(screen.getByRole('heading', { name: /login/i })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /open account menu/i })).not.toBeInTheDocument()
})

test('restores a persisted session when the app is mounted after a refresh', async () => {
  localStorage.setItem('forklore-auth-session', JSON.stringify({
    id: 7,
    username: 'alice',
    accessToken: 'test-token',
  }))
  const fetchMock = vi.fn((url) => Promise.resolve({
    ok: true,
    json: async () => url === '/api/tags' || url === '/api/users/7/stories'
      ? []
      : { items: [], page: 0, size: 12, totalPages: 0 },
  }))
  vi.stubGlobal('fetch', fetchMock)

  render(<App />)

  expect(await screen.findByRole('heading', { name: 'My stories' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /open account menu/i })).toBeInTheDocument()
  expect(getAccessToken()).toBe('test-token')
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/users/7/stories',
    expect.objectContaining({
      headers: expect.objectContaining({
        'Content-Type': 'application/json',
        Authorization: expect.stringContaining('test-token'),
      }),
    }),
  )
})

test('requires login after a persisted session receives an unauthorized response', async () => {
  localStorage.setItem('forklore-auth-session', JSON.stringify({
    id: 7,
    username: 'alice',
    accessToken: 'invalid-token',
  }))
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: false, status: 401 }),
  )

  render(<App />)

  expect(await screen.findByRole('heading', { name: /welcome to forklore/i }))
    .toBeInTheDocument()
  expect(screen.getByRole('link', { name: /log in/i })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /open account menu/i })).not.toBeInTheDocument()
  expect(localStorage.getItem('forklore-auth-session')).toBeNull()
  expect(getAccessToken()).toBeNull()
})

// Test for the full login and logout flow
test('welcomes the user after login and returns to the logged-out home after logout', async () => {
  const fetchMock = vi.fn((url) =>
      Promise.resolve({
        ok: true,
        json: async () => {
          if (url === '/api/auth/login') {
            return { id: 7, username: 'alice', accessToken: 'test-token' }
          }
          if (url === '/api/users/7/username') {
            return { id: 7, username: 'alicia', email: 'a@x.com' }
          }
          // The discovery page asks for a page of public stories, My stories for a plain list
          return url.startsWith('/api/stories')
            ? { items: [], page: 0, size: 12, totalElements: 0, totalPages: 0 }
            : []
        },
      })
    )
  vi.stubGlobal('fetch', fetchMock)
  const { unmount } = render(<App />)

  fireEvent.click(screen.getByRole('link', { name: /log in/i }))
  fireEvent.change(screen.getByLabelText(/username/i), {
    target: { value: 'alice' },
  })
  fireEvent.change(screen.getByLabelText(/^password/i), {
    target: { value: 'secret123' },
  })
  fireEvent.click(screen.getByRole('button', { name: /^login$/i }))

  // The home page after login is My stories; Discover remains available in the header.
  expect(await screen.findByRole('heading', { name: 'My stories' })).toBeInTheDocument()
  expect(await screen.findByText('Welcome alice')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: /open account menu/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Settings' }))
  expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Account' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Appearance' })).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Change username' }))
  fireEvent.change(screen.getByLabelText(/^new username/i), { target: { value: 'alicia' } })
  fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))
  expect(await screen.findByRole('status')).toHaveTextContent(/username has been updated/i)
  fireEvent.click(screen.getByRole('link', { name: 'Discover' }))
  expect(await screen.findByText('Welcome alicia')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('link', { name: 'My stories' }))
  expect(await screen.findByRole('heading', { name: 'My stories' })).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledWith('/api/users/7/stories', {
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer test-token',
    },
  })

  fireEvent.click(screen.getByRole('button', { name: /open account menu/i }))
  fireEvent.click(screen.getByRole('menuitem', { name: /logout/i }))

  expect(screen.getByRole('heading', { name: /welcome to forklore/i })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /open account menu/i })).not.toBeInTheDocument()
  expect(localStorage.getItem('forklore-auth-session')).toBeNull()
  expect(getAccessToken()).toBeNull()

  unmount()
  render(<App />)

  expect(screen.getByRole('heading', { name: /welcome to forklore/i })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /open account menu/i })).not.toBeInTheDocument()
})
