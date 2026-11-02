import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import UnsavedChangesDialog from './UnsavedChangesDialog'

function renderDialog(props = {}) {
  const handlers = { onSave: vi.fn(), onDiscard: vi.fn(), onCancel: vi.fn() }
  render(<UnsavedChangesDialog open isSaving={false} error="" {...handlers} {...props} />)
  return handlers
}

describe('UnsavedChangesDialog', () => {
  it('is not shown when closed', () => {
    renderDialog({ open: false })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('calls the matching handler for each button', () => {
    const { onSave, onDiscard, onCancel } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onDiscard).toHaveBeenCalledTimes(1)
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('disables every button while saving', () => {
    renderDialog({ isSaving: true })

    expect(screen.getByRole('button', { name: 'Saving...' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Discard' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  })

  it('disables Save when the edits cannot be saved, and shows the error', () => {
    renderDialog({ canSave: false, error: 'Give the chapter a title.' })

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent('Give the chapter a title.')
    expect(screen.getByRole('button', { name: 'Discard' })).toBeEnabled()
  })
})
