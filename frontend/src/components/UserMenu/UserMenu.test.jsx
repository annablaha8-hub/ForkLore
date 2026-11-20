import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../../auth/context'
import UserMenu from './UserMenu'

// Tests for the user menu, which holds the logout option
describe('UserMenu', () => {
  // Test for opening the account menu and logging out
  it('logs the user out from the account menu', () => {
    const setUser = vi.fn()
    render(
      <AuthContext.Provider value={{ user: { id: 7, username: 'alice' }, setUser }}>
        <MemoryRouter>
          <UserMenu />
        </MemoryRouter>
      </AuthContext.Provider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /open account menu/i }))
    fireEvent.click(screen.getByRole('menuitem', { name: /logout/i }))

    expect(setUser).toHaveBeenCalledWith(null)
  })

  it('does not show account settings actions in the profile menu', () => {
    render(
      <AuthContext.Provider value={{ user: { id: 7, username: 'alice' }, setUser: vi.fn() }}>
        <MemoryRouter>
          <UserMenu />
        </MemoryRouter>
      </AuthContext.Provider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /open account menu/i }))

    expect(screen.queryByRole('menuitem', { name: /change password/i })).not.toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: /logout/i })).toBeInTheDocument()
  })

  it('navigates to settings from the profile menu while keeping logout available', () => {
    render(
      <AuthContext.Provider value={{ user: { id: 7, username: 'alice' }, setUser: vi.fn() }}>
        <MemoryRouter>
          <Routes>
            <Route path="/" element={<UserMenu />} />
            <Route path="/settings" element={<p>settings page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /open account menu/i }))
    expect(screen.getByRole('menuitem', { name: /logout/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Settings' }))

    expect(screen.getByText('settings page')).toBeInTheDocument()
  })
})
