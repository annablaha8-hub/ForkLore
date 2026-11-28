import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import CommentTools, { TIP_STORAGE_PREFIX } from './CommentTools'

const comments = [
  {
    id: 1,
    authorUsername: 'dana',
    body: 'Tighten this opening.',
    fromOffset: 1,
    toOffset: 8,
    quotedText: 'You arrive',
  },
  {
    id: 2,
    authorUsername: 'dana',
    body: 'Chapter feels long.',
    fromOffset: null,
    toOffset: null,
    quotedText: null,
  },
]

function renderTools(overrides = {}) {
  const editorRootRef = { current: document.createElement('div') }
  document.body.append(editorRootRef.current)
  const props = {
    editor: {
      state: {
        selection: { from: 1, to: 5, empty: false },
        doc: { textBetween: () => 'You a' },
      },
    },
    editorRootRef,
    comments,
    canComment: true,
    canResolve: true,
    showTip: false,
    userId: 7,
    onAdd: vi.fn().mockResolvedValue({}),
    onResolve: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
  render(<CommentTools {...props} />)
  return { ...props, editorRootRef }
}

describe('CommentTools', () => {
  afterEach(() => {
    cleanup()
    window.localStorage.removeItem(`${TIP_STORAGE_PREFIX}7`)
  })

  it('opens a compose popover from the context menu for a selection', async () => {
    const { editorRootRef, onAdd } = renderTools()

    fireEvent.contextMenu(editorRootRef.current, { clientX: 40, clientY: 80 })
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Comment on selection' }))

    expect(await screen.findByLabelText('Comment')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Comment'), { target: { value: 'Needs work' } })
    fireEvent.click(screen.getByRole('button', { name: 'Comment' }))

    await waitFor(() => expect(onAdd).toHaveBeenCalledWith({
      body: 'Needs work',
      fromOffset: 1,
      toOffset: 5,
      quotedText: 'You a',
    }))
  })

  it('shows the tip once for commenters and remembers dismissal', async () => {
    renderTools({ showTip: true })
    expect(screen.getByText('Highlight text and right click to leave a comment')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(window.localStorage.getItem(`${TIP_STORAGE_PREFIX}7`)).toBe('1')
    await waitFor(() => {
      expect(screen.queryByText('Highlight text and right click to leave a comment')).not.toBeInTheDocument()
    })
  })

  it('does not show the tip to non-commenters', () => {
    renderTools({ showTip: false })
    expect(screen.queryByText('Highlight text and right click to leave a comment')).not.toBeInTheDocument()
  })

  it('lists chapter-level comments and resolves from the view popover', async () => {
    const { onResolve } = renderTools()

    fireEvent.click(screen.getByRole('button', { name: 'Chapter comments' }))
    const chapterMenu = await screen.findByRole('menu')
    fireEvent.click(within(chapterMenu).getByText('Chapter feels long.'))

    const dialog = await screen.findByText('Chapter feels long.')
    expect(dialog).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Resolve comment' }))
    await waitFor(() => expect(onResolve).toHaveBeenCalledWith(2))
  })

  it('does not open the context menu when the user cannot comment', () => {
    const { editorRootRef } = renderTools({ canComment: false })
    fireEvent.contextMenu(editorRootRef.current, { clientX: 40, clientY: 80 })
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument()
  })
})
