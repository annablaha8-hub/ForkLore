import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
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
})
