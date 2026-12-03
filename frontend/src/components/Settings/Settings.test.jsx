import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useColorScheme } from '@mui/material/styles'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import UserSettingsProviders from '../../preferences/UserSettingsProviders'
import Settings from './Settings'

function ColorSchemeState() {
  const { mode } = useColorScheme()
  return <span data-testid="theme-mode">{mode}</span>
}

// Renders the settings route for a logged-in user, with a home route for redirect assertions.
function renderSettings(user, setUser = vi.fn()) {
  const renderUser = (currentUser) => (
    <AuthContext.Provider value={{ user: currentUser, setUser }}>
      <UserSettingsProviders>
        <MemoryRouter initialEntries={['/settings']}>
          <Routes>
            <Route path="/settings" element={<Settings />} />
            <Route path="/" element={<p>home page</p>} />
          </Routes>
        </MemoryRouter>
        <ColorSchemeState />
      </UserSettingsProviders>
    </AuthContext.Provider>
  )
  const result = render(renderUser(user))
  return {
    ...result,
    rerenderUser: (nextUser) => result.rerender(renderUser(nextUser)),
    setUser,
  }
}

describe('Settings', () => {
  const userIds = ['7', '8', 'anonymous']

  const clearStoredSettings = () => {
    userIds.forEach((userId) => {
      window.localStorage.removeItem(`forklore.mode.${userId}`)
      window.localStorage.removeItem(`forklore.preferences.v1.${userId}`)
    })
  }

  beforeEach(clearStoredSettings)

  afterEach(() => {
    vi.unstubAllGlobals()
    clearStoredSettings()
    document.documentElement.removeAttribute('data-light')
    document.documentElement.removeAttribute('data-dark')
    document.documentElement.removeAttribute('data-editor-font-size')
    document.documentElement.removeAttribute('data-editor-width')
    document.documentElement.removeAttribute('data-reduce-motion')
    document.documentElement.removeAttribute('data-interface-text')
  })

  it('shows the settings sections and profile menu for a logged-in user', () => {
    renderSettings({ id: 7, username: 'alice' })

    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Account' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Appearance' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /open account menu/i })).toBeInTheDocument()
    const account = screen.getByRole('region', { name: 'Account' })
    expect(within(account).getByRole('heading', { name: 'Username' })).toBeInTheDocument()
    expect(within(account).getByText('alice')).toBeInTheDocument()
    const accountText = account.textContent
    expect(accountText.indexOf('Username')).toBeLessThan(accountText.indexOf('Password'))
    expect(within(account).getByRole('button', { name: /^change username$/i }))
      .toHaveClass('settings-action-button')
    expect(within(account).getByRole('button', { name: /^change password$/i }))
      .toHaveClass('settings-action-button')
    expect(screen.queryByLabelText(/^new username/i)).not.toBeInTheDocument()
  })

  it.each(['light', 'dark'])('opens help in %s mode and preserves the selected mode', async (mode) => {
    window.localStorage.setItem('forklore.mode.7', mode)
    renderSettings({ id: 7, username: 'alice' })

    await waitFor(() => expect(document.documentElement).toHaveAttribute(`data-${mode}`))
    fireEvent.click(screen.getByRole('button', { name: 'Help' }))

    expect(await screen.findByRole('dialog', { name: 'Settings help' }))
      .toHaveTextContent(/manage your account and preferences/i)
    fireEvent.click(screen.getByRole('button', { name: 'Close help' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(document.documentElement).toHaveAttribute(`data-${mode}`)
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
  })

  it('redirects a logged-out visitor to the home page', () => {
    renderSettings(null)

    expect(screen.getByText('home page')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Settings' })).not.toBeInTheDocument()
  })

  it('updates the username and confirms the change', async () => {
    const updated = { id: 7, username: 'alicia', email: 'a@x.com' }
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => updated })
    vi.stubGlobal('fetch', fetchMock)
    const { setUser } = renderSettings({ id: 7, username: 'alice' })

    fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))
    fireEvent.change(screen.getByLabelText(/^new username/i), { target: { value: 'alicia' } })
    fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))

    expect(await screen.findByRole('status')).toHaveTextContent(/username has been updated/i)
    await waitFor(() => expect(setUser).toHaveBeenCalledWith(updated))
    expect(screen.queryByLabelText(/^new username/i)).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/users/7/username', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'alicia' }),
    })
  })

  it('does not send an unchanged username', () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    renderSettings({ id: 7, username: 'alice' })

    fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))
    fireEvent.change(screen.getByLabelText(/^new username/i), { target: { value: 'alice' } })
    fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))

    expect(screen.getByRole('alert')).toHaveTextContent(/must be different/i)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows the server error when the username is taken', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 409 }))
    const { setUser } = renderSettings({ id: 7, username: 'alice' })

    fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))
    fireEvent.change(screen.getByLabelText(/^new username/i), { target: { value: 'bob' } })
    fireEvent.click(screen.getByRole('button', { name: /^change username$/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/already taken/i)
    expect(setUser).not.toHaveBeenCalled()
  })

  it('opens the password change dialog from Settings', () => {
    renderSettings({ id: 7, username: 'alice' })

    fireEvent.click(screen.getByRole('button', { name: /^change password$/i }))

    expect(screen.getByLabelText(/current password/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/^new password/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/confirm new password/i)).toBeInTheDocument()
  })

  it('uses the system color mode when no preference has been saved', async () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({
      matches: true,
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })))
    renderSettings({ id: 7, username: 'alice' })

    await waitFor(() => {
      expect(screen.getByLabelText('Dark mode')).toBeChecked()
      expect(document.documentElement).toHaveAttribute('data-dark')
    })
    expect(screen.getByTestId('theme-mode')).toHaveTextContent('system')
    expect(window.localStorage.getItem('forklore.mode.7')).toBeNull()
  })

  it('switches color mode and persists the selection across provider remounts', async () => {
    const firstRender = renderSettings({ id: 7, username: 'alice' })

    fireEvent.click(screen.getByLabelText('Dark mode'))

    expect(screen.getByLabelText('Dark mode')).toBeChecked()
    expect(screen.getByTestId('theme-mode')).toHaveTextContent('dark')
    await waitFor(() => {
      expect(window.localStorage.getItem('forklore.mode.7')).toBe('dark')
      expect(document.documentElement).toHaveAttribute('data-dark')
    })
    expect(screen.getByLabelText('Dark mode')).toBeChecked()

    firstRender.unmount()
    renderSettings({ id: 7, username: 'alice' })

    expect(screen.getByLabelText('Dark mode')).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-dark')
  })

  it('saves light mode when selected', async () => {
    renderSettings({ id: 7, username: 'alice' })

    fireEvent.click(screen.getByLabelText('Dark mode'))
    fireEvent.click(screen.getByLabelText('Light mode'))

    await waitFor(() => {
      expect(window.localStorage.getItem('forklore.mode.7')).toBe('light')
      expect(document.documentElement).toHaveAttribute('data-light')
    })
    expect(screen.getByLabelText('Light mode')).toBeChecked()
  })

  it('updates and persists writing preferences', async () => {
    const firstRender = renderSettings({ id: 7, username: 'alice' })

    expect(screen.getByRole('heading', { name: 'Writing' })).toBeInTheDocument()
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Editor text size' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Large' }))
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Editor text width' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Wide' }))

    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute('data-editor-font-size', 'large')
      expect(document.documentElement).toHaveAttribute('data-editor-width', 'wide')
      expect(JSON.parse(window.localStorage.getItem('forklore.preferences.v1.7'))).toMatchObject({
        editorFontSize: 'large',
        editorWidth: 'wide',
      })
    })

    firstRender.unmount()
    renderSettings({ id: 7, username: 'alice' })

    expect(screen.getByRole('combobox', { name: 'Editor text size' })).toHaveTextContent('Large')
    expect(screen.getByRole('combobox', { name: 'Editor text width' })).toHaveTextContent('Wide')
  })

  it('applies and persists accessibility preferences', async () => {
    const firstRender = renderSettings({ id: 7, username: 'alice' })

    expect(screen.getByRole('heading', { name: 'Accessibility' })).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Larger interface text'))
    fireEvent.click(screen.getByLabelText('Reduce motion'))

    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute('data-interface-text', 'large')
      expect(document.documentElement).toHaveAttribute('data-reduce-motion', 'true')
      expect(JSON.parse(window.localStorage.getItem('forklore.preferences.v1.7'))).toMatchObject({
        largerInterfaceText: true,
        reduceMotion: true,
      })
    })

    firstRender.unmount()
    renderSettings({ id: 7, username: 'alice' })

    expect(screen.getByLabelText('Larger interface text')).toBeChecked()
    expect(screen.getByLabelText('Reduce motion')).toBeChecked()
  })

  it('uses the operating system reduced-motion preference until the user chooses', async () => {
    vi.stubGlobal('matchMedia', vi.fn((query) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    })))
    renderSettings({ id: 7, username: 'alice' })

    await waitFor(() => {
      expect(screen.getByLabelText('Reduce motion')).toBeChecked()
      expect(document.documentElement).toHaveAttribute('data-reduce-motion', 'true')
    })
    expect(window.localStorage.getItem('forklore.preferences.v1.7')).toBeNull()
  })

  it('keeps preferences isolated between accounts and restores them on return', async () => {
    const aliceRender = renderSettings({ id: 7, username: 'alice' })
    fireEvent.click(screen.getByLabelText('Dark mode'))
    fireEvent.click(screen.getByLabelText('Larger interface text'))
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Editor text size' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Large' }))

    await waitFor(() => {
      expect(window.localStorage.getItem('forklore.mode.7')).toBe('dark')
      expect(JSON.parse(window.localStorage.getItem('forklore.preferences.v1.7')))
        .toMatchObject({ editorFontSize: 'large', largerInterfaceText: true })
    })

    aliceRender.rerenderUser({ id: 8, username: 'bob' })

    await waitFor(() => {
      expect(screen.getByLabelText('Light mode')).toBeChecked()
      expect(screen.getByRole('combobox', { name: 'Editor text size' }))
        .toHaveTextContent('Medium')
      expect(screen.getByLabelText('Larger interface text')).not.toBeChecked()
      expect(document.documentElement).toHaveAttribute('data-editor-font-size', 'medium')
      expect(document.documentElement).toHaveAttribute('data-interface-text', 'normal')
    })

    aliceRender.rerenderUser({ id: 7, username: 'alice' })

    await waitFor(() => {
      expect(screen.getByLabelText('Dark mode')).toBeChecked()
      expect(screen.getByRole('combobox', { name: 'Editor text size' }))
        .toHaveTextContent('Large')
      expect(screen.getByLabelText('Larger interface text')).toBeChecked()
    })
  })
})
