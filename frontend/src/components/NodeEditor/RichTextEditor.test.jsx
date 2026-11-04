import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import RichTextEditor from './RichTextEditor'

describe('RichTextEditor', () => {
  it('shows Markdown as formatted text', async () => {
    render(<RichTextEditor value={'Some **bold** and *italic* words.\n\n- one\n- two'} onChange={vi.fn()} />)

    const text = await screen.findByRole('textbox', { name: 'Chapter text' })
    expect(text.querySelector('strong')).toHaveTextContent('bold')
    expect(text.querySelector('em')).toHaveTextContent('italic')
    expect(text.querySelectorAll('li')).toHaveLength(2)
  })

  it('has buttons for the formatting that Markdown can hold', async () => {
    render(<RichTextEditor value="Hello" onChange={vi.fn()} />)
    await screen.findByRole('textbox', { name: 'Chapter text' })

    for (const name of ['Bold', 'Italic', 'Heading 1', 'Heading 2', 'Bulleted list', 'Numbered list']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
    expect(screen.queryByRole('button', { name: /underline/i })).not.toBeInTheDocument()
  })

  it('reports the new Markdown when formatting is applied', async () => {
    const onChange = vi.fn()
    render(<RichTextEditor value="Hello" onChange={onChange} />)
    await screen.findByRole('textbox', { name: 'Chapter text' })

    fireEvent.click(screen.getByRole('button', { name: 'Heading 1' }))
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('# Hello'))

    fireEvent.click(screen.getByRole('button', { name: 'Heading 1' }))
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('Hello'))

    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }))
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('- Hello'))
  })

  it('does not report a change just for opening the text', async () => {
    const onChange = vi.fn()
    render(<RichTextEditor value={'Plain text.'} onChange={onChange} />)
    await screen.findByRole('textbox', { name: 'Chapter text' })

    expect(onChange).not.toHaveBeenCalled()
  })
})
