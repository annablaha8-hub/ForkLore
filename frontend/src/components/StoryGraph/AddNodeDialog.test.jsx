import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import AddNodeDialog from './AddNodeDialog'

function renderDialog({ fromNodeId = null, onSubmit = vi.fn() } = {}) {
  const onClose = vi.fn()
  render(
    <AddNodeDialog open fromNodeId={fromNodeId} onClose={onClose} onSubmit={onSubmit} />,
  )
  return { onClose, onSubmit }
}

describe('AddNodeDialog', () => {
  it('asks only for a title when adding the opening chapter', () => {
    renderDialog()

    expect(screen.getByRole('heading', { name: 'Add opening chapter' })).toBeInTheDocument()
    expect(screen.getByLabelText(/chapter title/i)).toBeRequired()
    expect(screen.queryByLabelText(/choice text/i)).not.toBeInTheDocument()
  })

  it('asks for the choice and the title when adding a branch', () => {
    renderDialog({ fromNodeId: 1 })

    expect(screen.getByRole('heading', { name: 'Add a branch' })).toBeInTheDocument()
    expect(screen.getByLabelText(/choice text/i)).toBeRequired()
    expect(screen.getByLabelText(/chapter title/i)).toBeRequired()
  })

  it('submits the opening chapter with no choice', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const { onClose } = renderDialog({ onSubmit })

    fireEvent.change(screen.getByLabelText(/chapter title/i), { target: { value: 'Arrival' } })
    fireEvent.click(screen.getByRole('button', { name: /add chapter/i }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({
      fromNodeId: null,
      title: 'Arrival',
      label: null,
    }))
    expect(onClose).toHaveBeenCalled()
  })

  it('submits a branch with the chapter it comes from', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    renderDialog({ fromNodeId: 4, onSubmit })

    fireEvent.change(screen.getByLabelText(/choice text/i), { target: { value: 'Climb' } })
    fireEvent.change(screen.getByLabelText(/chapter title/i), { target: { value: 'Tower' } })
    fireEvent.click(screen.getByRole('button', { name: /add chapter/i }))

    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({
      fromNodeId: 4,
      title: 'Tower',
      label: 'Climb',
    }))
  })

  it('shows the error and stays open when adding fails', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('Check the chapter title.'))
    const { onClose } = renderDialog({ fromNodeId: 4, onSubmit })

    fireEvent.change(screen.getByLabelText(/choice text/i), { target: { value: 'Climb' } })
    fireEvent.change(screen.getByLabelText(/chapter title/i), { target: { value: 'Tower' } })
    fireEvent.click(screen.getByRole('button', { name: /add chapter/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Check the chapter title.')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes without submitting when cancelled', () => {
    const { onClose, onSubmit } = renderDialog()

    fireEvent.change(screen.getByLabelText(/chapter title/i), { target: { value: 'Arrival' } })
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }))

    expect(onClose).toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})
