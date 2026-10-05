import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import MenuAppBar from './MenuAppBar'

describe('MenuAppBar', () => {
  it('renders the brand, dashboard navigation, and account control', () => {
    render(
      <MemoryRouter>
        <MenuAppBar />
      </MemoryRouter>,
    )

    expect(screen.getAllByRole('link', { name: 'ForkLore' })).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /open account menu/i }),
    ).toBeInTheDocument()
  })

  it('opens the account menu with a login link', () => {
    render(
      <MemoryRouter>
        <MenuAppBar />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: /open account menu/i }))

    expect(screen.getByRole('menuitem', { name: /log in/i })).toHaveAttribute(
      'href',
      '/login',
    )
  })
})