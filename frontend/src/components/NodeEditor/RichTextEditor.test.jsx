import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { providers } = vi.hoisted(() => ({
  providers: [],
}))

vi.mock('@hocuspocus/provider', async () => {
  const { Awareness } = await import('y-protocols/awareness')
  return {
    HocuspocusProvider: class {
      constructor({ document, onAuthenticationFailed, onStateless }) {
        this.synced = false
        this.unsyncedChanges = 0
        this.onAuthenticationFailed = onAuthenticationFailed
        this.onStateless = onStateless
        this.listeners = new Map()
        this.awareness = new Awareness(document)
        providers.push(this)
      }

      on(event, callback) {
        this.listeners.set(event, callback)
      }

      off(event, callback) {
        if (this.listeners.get(event) === callback) {
          this.listeners.delete(event)
        }
      }

      emit(event) {
        this.listeners.get(event)?.()
      }

      destroy() {
        this.awareness.destroy()
      }
    },
  }
})

import { collaboratorColor } from './collaboratorColor'
import RichTextEditor from './RichTextEditor'

beforeEach(() => {
  providers.length = 0
})

// Render the editor and simulate the server synchronizing its document.
async function renderSyncedEditor(value, onChange = vi.fn(), props = {}) {
  render(<RichTextEditor value={value} onChange={onChange} {...props} />)

  const text = await screen.findByRole('textbox', { name: 'Chapter text' })
  const provider = providers.at(-1)

  await waitFor(() => {
    expect(provider.listeners.has('synced')).toBe(true)
  })

  act(() => {
    provider.synced = true
    provider.emit('synced')
  })

  return { text, onChange }
}

describe('RichTextEditor', () => {
  it('shows Markdown as formatted text', async () => {
    const { text } = await renderSyncedEditor(
      'Some **bold** and *italic* words.\n\n- one\n- two',
    )

    await waitFor(() => {
      expect(text.querySelector('strong')).toHaveTextContent('bold')
      expect(text.querySelector('em')).toHaveTextContent('italic')
      expect(text.querySelectorAll('li')).toHaveLength(2)
    })
  })

  it('has buttons for the formatting that Markdown can hold', async () => {
    await renderSyncedEditor('Hello')

    for (const name of [
      'Bold',
      'Italic',
      'Heading 1',
      'Heading 2',
      'Bulleted list',
      'Numbered list',
    ]) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }

    expect(
      screen.queryByRole('button', { name: /underline/i }),
    ).not.toBeInTheDocument()
  })

  it('reports the new Markdown when formatting is applied', async () => {
    const onChange = vi.fn()
    await renderSyncedEditor('Hello', onChange)

    fireEvent.click(screen.getByRole('button', { name: 'Heading 1' }))
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('# Hello'))

    fireEvent.click(screen.getByRole('button', { name: 'Heading 1' }))
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('Hello'))

    fireEvent.click(screen.getByRole('button', { name: 'Bulleted list' }))
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('- Hello'))
  })

  it('does not report a change just for opening the text', async () => {
    const onChange = vi.fn()
    await renderSyncedEditor('Plain text.', onChange)

    expect(onChange).not.toHaveBeenCalled()
  })

  it('shows chapter comments and highlights inline comments', async () => {
    const inlineComment = {
      id: 7,
      fromOffset: 1,
      toOffset: 6,
      authorUsername: 'alice',
      body: 'A note',
    }
    const chapterComment = {
      id: 8,
      fromOffset: null,
      toOffset: null,
      authorUsername: 'bob',
      body: 'Chapter note',
    }
    const { text } = await renderSyncedEditor('Hello', vi.fn(), {
      comments: [inlineComment, chapterComment],
    })

    expect(await screen.findByRole('button', { name: 'Chapter comments' })).toBeInTheDocument()
    await waitFor(() => {
      expect(text.querySelector('[data-comment-id="7"]')).toHaveTextContent('Hello')
    })
  })

  it('shows the user name and color to the other editors', async () => {
    render(<RichTextEditor value="Hello" username="alice" />)
    await screen.findByRole('textbox', { name: 'Chapter text' })
    const { awareness } = providers.at(-1)

    await waitFor(() => expect(awareness.getLocalState()?.user?.name).toBe('alice'))
    expect(awareness.getLocalState().user.color).toBe(collaboratorColor('alice'))
  })

  it('lists the other people editing the chapter and updates when they leave', async () => {
    await renderSyncedEditor('Hello')
    const { awareness } = providers.at(-1)

    act(() => {
      awareness.states.set(42, { user: { name: 'bob', color: '#1565c0' } })
      awareness.emit('change', [{ added: [42], updated: [], removed: [] }, 'remote'])
    })
    const group = await screen.findByRole('group', { name: /also editing/i })
    expect(within(group).getByText('bob')).toBeInTheDocument()

    act(() => {
      awareness.states.delete(42)
      awareness.emit('change', [{ added: [], updated: [], removed: [42] }, 'remote'])
    })
    await waitFor(() => {
      expect(screen.queryByRole('group', { name: /also editing/i })).not.toBeInTheDocument()
    })
  })

  it('does not list the current user as another editor', async () => {
    await renderSyncedEditor('Hello')
    const { awareness } = providers.at(-1)

    await waitFor(() => expect(awareness.getLocalState()?.user).toBeDefined())
    act(() => {
      awareness.emit('change', [{ added: [], updated: [awareness.clientID], removed: [] }, 'local'])
    })

    expect(screen.queryByRole('group', { name: /also editing/i })).not.toBeInTheDocument()
  })

  it('tells the user when the server refuses the connection', async () => {
    render(<RichTextEditor value="Hello" />)
    await screen.findByRole('textbox', { name: 'Chapter text' })

    act(() => providers.at(-1).onAuthenticationFailed({ reason: 'permission-denied' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/no longer have access/i)
    expect(screen.queryByRole('textbox', { name: 'Chapter text' })).not.toBeInTheDocument()
  })

  it('passes the server save messages on', async () => {
    const onSaveNotice = vi.fn()
    render(<RichTextEditor value="Hello" onSaveNotice={onSaveNotice} />)
    await screen.findByRole('textbox', { name: 'Chapter text' })

    act(() => providers.at(-1).onStateless({ payload: JSON.stringify({ type: 'content-too-long' }) }))
    act(() => providers.at(-1).onStateless({ payload: 'not json' }))

    expect(onSaveNotice).toHaveBeenCalledTimes(1)
    expect(onSaveNotice).toHaveBeenCalledWith('content-too-long')
  })

  it('reports whether the server still lacks some edits', async () => {
    const onSyncChange = vi.fn()
    render(<RichTextEditor value="Hello" onSyncChange={onSyncChange} />)
    await screen.findByRole('textbox', { name: 'Chapter text' })
    const provider = providers.at(-1)
    await waitFor(() => expect(provider.listeners.has('unsyncedChanges')).toBe(true))

    act(() => {
      provider.unsyncedChanges = 2
      provider.emit('unsyncedChanges')
    })
    expect(onSyncChange).toHaveBeenLastCalledWith(true)

    act(() => {
      provider.unsyncedChanges = 0
      provider.emit('unsyncedChanges')
    })
    expect(onSyncChange).toHaveBeenLastCalledWith(false)
  })
})
