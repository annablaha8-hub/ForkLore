import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import OptionsPopUp from './OptionsPopUp'

// Renders the menu for a story the user holds the given role on
function renderMenu(role) {
  const onEdit = vi.fn()
  const onDelete = vi.fn()
  render(
    <OptionsPopUp story={{ id: 1, title: 'Lighthouse', role }} onEdit={onEdit} onDelete={onDelete} />,
  )
  return { onEdit, onDelete }
}

// Tests for the three-dot menu on a story card
describe('OptionsPopUp', () => {
  it('offers edit and delete to the owner', () => {
    renderMenu('owner')

    fireEvent.click(screen.getByRole('button', { name: /options for lighthouse/i }))

    expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeInTheDocument()
  })

  it('offers only edit to an editor', () => {
    renderMenu('editor')

    fireEvent.click(screen.getByRole('button', { name: /options for lighthouse/i }))

    expect(screen.getByRole('menuitem', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('shows no button to a viewer', () => {
    renderMenu('viewer')

    expect(screen.queryByRole('button', { name: /options for lighthouse/i })).not.toBeInTheDocument()
  })

  it('runs the chosen action', () => {
    const { onEdit, onDelete } = renderMenu('owner')

    fireEvent.click(screen.getByRole('button', { name: /options for lighthouse/i }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }))

    expect(onDelete).toHaveBeenCalled()
    expect(onEdit).not.toHaveBeenCalled()
  })
})
