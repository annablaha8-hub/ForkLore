import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import HelpButton from './HelpButton'

/*
 * Tests for the HelpButton component. It checks that the button has an accessible name,
 * is keyboard focusable, and calls its click handler when clicked.
 */
describe('HelpButton', () => {
  it('has an accessible name, is keyboard focusable, and calls its handler', () => {
    const onClick = vi.fn()
    render(<HelpButton onClick={onClick} />)

    const button = screen.getByRole('button', { name: 'Help' })
    expect(button).toHaveAttribute('type', 'button')
    expect(button.tabIndex).toBe(0)

    button.focus()
    expect(button).toHaveFocus()

    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledOnce()
  })
})
