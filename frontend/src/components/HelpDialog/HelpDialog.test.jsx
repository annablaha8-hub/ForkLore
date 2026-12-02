import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import HelpDialog from './HelpDialog'

/*
  * Tests for the HelpDialog component. It checks that the dialog displays the title and help content,
  * and that the close button and Escape key call the onClose handler.
  */
describe('HelpDialog', () => {
  it('displays the page title and its help content', () => {
    render(
      <HelpDialog open onClose={vi.fn()} title="Discover stories">
        <p>Search stories and filter by tag.</p>
      </HelpDialog>,
    )

    expect(screen.getByRole('dialog', { name: 'Discover stories help' })).toBeInTheDocument()
    expect(screen.getByText('Search stories and filter by tag.')).toBeInTheDocument()
  })

  it('calls onClose from the close button and supports Escape', () => {
    const onClose = vi.fn()
    render(
      <HelpDialog open onClose={onClose} title="Story editor">
        <p>Edit the current story.</p>
      </HelpDialog>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Close help' }))
    expect(onClose).toHaveBeenCalledOnce()

    onClose.mockClear()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
  })
})
