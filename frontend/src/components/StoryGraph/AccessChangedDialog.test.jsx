import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import AccessChangedDialog from './AccessChangedDialog'

function renderDialog(props = {}) {
  const handlers = { onRefresh: vi.fn(), onClose: vi.fn() }
  render(<AccessChangedDialog open previousRole="EDITOR" role="VIEWER" {...handlers} {...props} />)
  return handlers
}

describe('AccessChangedDialog', () => {
  it('is not shown when closed', () => {
    renderDialog({ open: false })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says the permissions changed and lists the old and the new role', () => {
    renderDialog({ previousRole: 'EDITOR', role: 'VIEWER' })

    expect(screen.getByRole('dialog', { name: /permissions changed/i })).toBeInTheDocument()
    expect(screen.getByText('Previous role: Editor (can edit chapters and story details)'))
      .toBeInTheDocument()
    expect(screen.getByText('New role: Viewer (can read but cannot edit or comment)'))
      .toBeInTheDocument()
  })

  it.each([
    ['OWNER', 'Owner (can edit chapters and story details, and manage collaborators)'],
    ['EDITOR', 'Editor (can edit chapters and story details)'],
    ['COMMENTER', 'Commenter (can comment but cannot edit)'],
    ['VIEWER', 'Viewer (can read but cannot edit or comment)'],
    ['NONE', 'No access (cannot open this story)'],
  ])('explains what the %s role allows, for the new role and for the old one', (role, description) => {
    renderDialog({ previousRole: role, role })

    expect(screen.getByText(`Previous role: ${description}`)).toBeInTheDocument()
    expect(screen.getByText(`New role: ${description}`)).toBeInTheDocument()
  })

  it('shows an unknown role by its name instead of leaving a gap', () => {
    renderDialog({ role: 'GUEST' })

    expect(screen.getByText('New role: GUEST')).toBeInTheDocument()
  })

  it('prompts the user to refresh the page', () => {
    renderDialog()

    expect(screen.getByText(/refresh the page/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Refresh page' })).toBeInTheDocument()
  })

  it('refreshes only when Refresh page is clicked', () => {
    const { onRefresh, onClose } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Refresh page' }))

    expect(onRefresh).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('lets the user carry on without refreshing', () => {
    const { onRefresh, onClose } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Later' }))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onRefresh).not.toHaveBeenCalled()
  })
})
