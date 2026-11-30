import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  MAX_CONTENT_BYTES, MAX_LABEL_LENGTH, contentBytes, useNodeEditor,
} from './useNodeEditor'

const arrival = { id: 1, storyId: 3, title: 'Arrival', content: 'Opening text.' }

const climb = { id: 10, storyId: 3, fromNodeId: 0, toNodeId: 1, label: 'Climb', displayOrder: 0 }
const shortcut = { id: 11, storyId: 3, fromNodeId: 5, toNodeId: 1, label: 'Take the shortcut', displayOrder: 1 }

/**
 * GET returns the chapter. PUT echoes the body back, or fails with saveStatus for a chapter and
 * edgeSaveStatus for a choice.
 */
function stubFetch({ node = arrival, saveStatus = 200, edgeSaveStatus = 200, getStatus = 200 } = {}) {
  const fetchMock = vi.fn((url, options = {}) => {
    if (options.method === 'PUT') {
      const isEdge = String(url).includes('/edges/')
      const status = isEdge ? edgeSaveStatus : saveStatus
      const target = isEdge ? [climb, shortcut].find((edge) => String(url).endsWith(`/${edge.id}`)) : node
      return Promise.resolve({
        ok: status < 400,
        status,
        json: async () => ({ ...target, ...JSON.parse(options.body) }),
      })
    }
    return Promise.resolve({ ok: getStatus < 400, status: getStatus, json: async () => node })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Renders the hook. The test plays the page's part: a saved choice replaces the edge it passes. */
async function renderLoaded({ onNodeSaved, onEdgeSaved, nodeId = 1, edges = [] } = {}) {
  let current = edges
  const callbacks = {
    onNodeSaved,
    onEdgeSaved: (updated) => {
      onEdgeSaved?.(updated)
      current = current.map((edge) => (edge.id === updated.id ? updated : edge))
      hook.rerender({ id: nodeId, edges: current })
    },
  }
  const hook = renderHook(
    ({ id, edges: passed }) => useNodeEditor(3, id, passed, callbacks),
    { initialProps: { id: nodeId, edges } },
  )
  await waitFor(() => expect(hook.result.current.isLoading).toBe(false))
  return hook
}

describe('contentBytes', () => {
  it('counts UTF-8 bytes rather than characters', () => {
    expect(contentBytes('abc')).toBe(3)
    expect(contentBytes('é')).toBe(2)
    expect(contentBytes('€')).toBe(3)
    expect(contentBytes('😀')).toBe(4)
  })
})

describe('useNodeEditor', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the chapter', async () => {
    const fetchMock = stubFetch()
    const { result } = await renderLoaded()

    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes/1', {
      headers: { 'Content-Type': 'application/json' },
    })
    expect(result.current.title).toBe('Arrival')
    expect(result.current.content).toBe('Opening text.')
    expect(result.current.isDirty).toBe(false)
    expect(result.current.isValid).toBe(true)
    expect(result.current.loadError).toBe('')
  })

  it('does nothing without a chapter', () => {
    const fetchMock = stubFetch()
    const { result } = renderHook(() => useNodeEditor(3, null))

    expect(result.current.isLoading).toBe(false)
    expect(result.current.title).toBe('')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('reports a load error', async () => {
    stubFetch({ getStatus: 404 })
    const { result } = await renderLoaded()

    expect(result.current.loadError).toBe('Chapter not found.')
    expect(result.current.title).toBe('')
  })

  it('is dirty once the title differs, but not when only the text does', async () => {
    stubFetch()
    const { result } = await renderLoaded()

    act(() => result.current.setTitle('Arrival 2'))
    expect(result.current.isDirty).toBe(true)

    act(() => result.current.setTitle('Arrival'))
    expect(result.current.isDirty).toBe(false)

    // The collaboration server saves the text, so it is never "unsaved".
    act(() => result.current.setContent('New text.'))
    expect(result.current.isDirty).toBe(false)
    expect(result.current.content).toBe('New text.')
  })

  it('is not valid with a blank title', async () => {
    stubFetch()
    const { result } = await renderLoaded()

    act(() => result.current.setTitle('   '))

    expect(result.current.isValid).toBe(false)
  })

  it('stays valid when the text is over the size limit, and still reports its size', async () => {
    stubFetch()
    const { result } = await renderLoaded()

    act(() => result.current.setContent('a'.repeat(MAX_CONTENT_BYTES)))
    expect(result.current.isValid).toBe(true)
    expect(result.current.bytes).toBe(MAX_CONTENT_BYTES)

    act(() => result.current.setContent('a'.repeat(MAX_CONTENT_BYTES + 1)))
    expect(result.current.isValid).toBe(true)
    expect(result.current.bytes).toBe(MAX_CONTENT_BYTES + 1)
  })

  it('saves a title without sending an over-long text', async () => {
    const fetchMock = stubFetch()
    const { result } = await renderLoaded()
    act(() => {
      result.current.setContent('a'.repeat(MAX_CONTENT_BYTES + 1))
      result.current.setTitle('Arrival 2')
    })

    let saved
    await act(async () => {
      saved = await result.current.save()
    })

    const put = fetchMock.mock.calls.find(([, options]) => options?.method === 'PUT')
    expect(saved).toBe(true)
    expect(JSON.parse(put[1].body)).toEqual({ title: 'Arrival 2', content: 'Opening text.' })
    expect(result.current.bytes).toBe(MAX_CONTENT_BYTES + 1)
    expect(result.current.isDirty).toBe(false)
  })

  it('tracks whether the chapter text is still being synced', async () => {
    stubFetch()
    const { result } = await renderLoaded()
    expect(result.current.isContentSyncing).toBe(false)

    act(() => result.current.setContentSyncing(true))

    expect(result.current.isContentSyncing).toBe(true)
    expect(result.current.isDirty).toBe(false)
  })

  it('saves both fields, clears the unsaved state, and reports the saved chapter', async () => {
    const fetchMock = stubFetch()
    const onNodeSaved = vi.fn()
    const { result } = await renderLoaded({ onNodeSaved })
    act(() => {
      result.current.setTitle('Arrival (revised)')
      result.current.setContent('Revised text.')
    })

    let saved
    await act(async () => {
      saved = await result.current.save()
    })

    expect(saved).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/3/nodes/1', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Arrival (revised)', content: 'Revised text.' }),
    })
    expect(result.current.isDirty).toBe(false)
    expect(result.current.title).toBe('Arrival (revised)')
    expect(result.current.isSaving).toBe(false)
    expect(onNodeSaved).toHaveBeenCalledWith(expect.objectContaining({ title: 'Arrival (revised)' }))
  })

  it('does not save when nothing changed or the edits are invalid', async () => {
    const fetchMock = stubFetch()
    const { result } = await renderLoaded()

    let saved
    await act(async () => {
      saved = await result.current.save()
    })
    expect(saved).toBe(false)

    act(() => result.current.setTitle(''))
    await act(async () => {
      saved = await result.current.save()
    })
    expect(saved).toBe(false)
    expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'PUT')).toHaveLength(0)
  })

  it('keeps the edits and reports the error when saving fails', async () => {
    stubFetch({ saveStatus: 400 })
    const onNodeSaved = vi.fn()
    const { result } = await renderLoaded({ onNodeSaved })
    act(() => result.current.setTitle('Changed'))

    let saved
    await act(async () => {
      saved = await result.current.save()
    })

    expect(saved).toBe(false)
    expect(result.current.saveError).toMatch(/enter a chapter title/i)
    expect(result.current.isDirty).toBe(true)
    expect(result.current.title).toBe('Changed')
    expect(onNodeSaved).not.toHaveBeenCalled()
  })

  it('discards the edits', async () => {
    stubFetch()
    const { result } = await renderLoaded()
    act(() => result.current.setTitle('Changed'))

    act(() => result.current.discard())

    expect(result.current.title).toBe('Arrival')
    expect(result.current.isDirty).toBe(false)
  })

  it('shows the new chapter, without the old edits, when the chapter changes', async () => {
    stubFetch()
    const { result, rerender } = await renderLoaded()
    act(() => result.current.setTitle('Changed'))

    rerender({ id: 2, edges: [] })
    expect(result.current.isLoading).toBe(true)
    expect(result.current.title).toBe('')
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.isDirty).toBe(false)
  })

  describe('branch text', () => {
    it('has none for the opening chapter', async () => {
      stubFetch()
      const { result } = await renderLoaded()

      expect(result.current.branches).toEqual([])
    })

    it('starts with the label of the choice leading in and is dirty once it changes', async () => {
      stubFetch()
      const { result } = await renderLoaded({ edges: [climb] })

      expect(result.current.branches).toEqual([{ edge: climb, label: 'Climb' }])
      expect(result.current.isDirty).toBe(false)

      act(() => result.current.setLabel(10, 'Climb up'))
      expect(result.current.isDirty).toBe(true)
      expect(result.current.title).toBe('Arrival')

      act(() => result.current.setLabel(10, 'Climb'))
      expect(result.current.isDirty).toBe(false)
    })

    it('treats a choice with no label as empty text', async () => {
      stubFetch()
      const { result } = await renderLoaded({ edges: [{ ...climb, label: null }] })

      expect(result.current.branches[0].label).toBe('')
      expect(result.current.isDirty).toBe(false)
    })

    it('is not valid when the branch text is too long', async () => {
      stubFetch()
      const { result } = await renderLoaded({ edges: [climb] })

      act(() => result.current.setLabel(10, 'a'.repeat(MAX_LABEL_LENGTH)))
      expect(result.current.isValid).toBe(true)
      act(() => result.current.setLabel(10, 'a'.repeat(MAX_LABEL_LENGTH + 1)))
      expect(result.current.isValid).toBe(false)
    })

    it('saves only the choice when only the branch text changed', async () => {
      const fetchMock = stubFetch()
      const onNodeSaved = vi.fn()
      const onEdgeSaved = vi.fn()
      const { result } = await renderLoaded({ edges: [climb], onNodeSaved, onEdgeSaved })
      act(() => result.current.setLabel(10, 'Climb up'))

      let saved
      await act(async () => {
        saved = await result.current.save()
      })

      const puts = fetchMock.mock.calls.filter(([, options]) => options?.method === 'PUT')
      expect(saved).toBe(true)
      expect(puts).toHaveLength(1)
      expect(puts[0][0]).toBe('/api/stories/3/edges/10')
      expect(JSON.parse(puts[0][1].body)).toEqual({ label: 'Climb up' })
      expect(onNodeSaved).not.toHaveBeenCalled()
      expect(onEdgeSaved).toHaveBeenCalledWith(expect.objectContaining({ label: 'Climb up' }))
      expect(result.current.branches[0].label).toBe('Climb up')
      expect(result.current.isDirty).toBe(false)
    })

    it('saves the chapter and then the choice when both changed', async () => {
      const fetchMock = stubFetch()
      const { result } = await renderLoaded({ edges: [climb] })
      act(() => {
        result.current.setTitle('Arrival (revised)')
        result.current.setLabel(10, 'Climb up')
      })

      await act(async () => {
        await result.current.save()
      })

      const urls = fetchMock.mock.calls
        .filter(([, options]) => options?.method === 'PUT')
        .map(([url]) => url)
      expect(urls).toEqual(['/api/stories/3/nodes/1', '/api/stories/3/edges/10'])
      expect(result.current.isDirty).toBe(false)
    })

    it('keeps only the branch text unsaved when the choice fails after the chapter saved', async () => {
      const fetchMock = stubFetch({ edgeSaveStatus: 400 })
      const { result } = await renderLoaded({ edges: [climb] })
      act(() => {
        result.current.setTitle('Arrival (revised)')
        result.current.setLabel(10, 'Climb up')
      })

      let saved
      await act(async () => {
        saved = await result.current.save()
      })

      expect(saved).toBe(false)
      expect(result.current.saveError).toMatch(/250 characters/)
      expect(result.current.isDirty).toBe(true)
      expect(result.current.branches[0].label).toBe('Climb up')

      // Trying again does not send the chapter a second time.
      await act(async () => {
        await result.current.save()
      })
      const nodePuts = fetchMock.mock.calls
        .filter(([url, options]) => options?.method === 'PUT' && String(url).includes('/nodes/'))
      expect(nodePuts).toHaveLength(1)
    })

    describe('with several choices leading in', () => {
      it('lists every choice, each with its own text', async () => {
        stubFetch()
        const { result } = await renderLoaded({ edges: [climb, shortcut] })

        expect(result.current.branches).toEqual([
          { edge: climb, label: 'Climb' },
          { edge: shortcut, label: 'Take the shortcut' },
        ])
      })

      it('edits one choice without touching the other', async () => {
        stubFetch()
        const { result } = await renderLoaded({ edges: [climb, shortcut] })

        act(() => result.current.setLabel(11, 'Sneak in'))

        expect(result.current.branches.map(({ label }) => label)).toEqual(['Climb', 'Sneak in'])
        expect(result.current.isDirty).toBe(true)
      })

      it('is not valid when any one of the texts is too long', async () => {
        stubFetch()
        const { result } = await renderLoaded({ edges: [climb, shortcut] })

        act(() => result.current.setLabel(11, 'a'.repeat(MAX_LABEL_LENGTH + 1)))

        expect(result.current.isValid).toBe(false)
      })

      it('saves only the choices that changed', async () => {
        const fetchMock = stubFetch()
        const { result } = await renderLoaded({ edges: [climb, shortcut] })
        act(() => result.current.setLabel(11, 'Sneak in'))

        await act(async () => {
          await result.current.save()
        })

        const puts = fetchMock.mock.calls.filter(([, options]) => options?.method === 'PUT')
        expect(puts.map(([url]) => url)).toEqual(['/api/stories/3/edges/11'])
        expect(result.current.isDirty).toBe(false)
        expect(result.current.branches[1].label).toBe('Sneak in')
      })

      it('saves every changed choice, in order, after the chapter', async () => {
        const fetchMock = stubFetch()
        const { result } = await renderLoaded({ edges: [climb, shortcut] })
        act(() => {
          result.current.setLabel(11, 'Sneak in')
          result.current.setTitle('Arrival (revised)')
          result.current.setLabel(10, 'Climb up')
        })

        await act(async () => {
          await result.current.save()
        })

        const urls = fetchMock.mock.calls
          .filter(([, options]) => options?.method === 'PUT')
          .map(([url]) => url)
        expect(urls).toEqual([
          '/api/stories/3/nodes/1',
          '/api/stories/3/edges/10',
          '/api/stories/3/edges/11',
        ])
        expect(result.current.isDirty).toBe(false)
      })

      it('stops at the first choice that fails and keeps the rest unsaved', async () => {
        const fetchMock = vi.fn((url, options = {}) => {
          if (options.method !== 'PUT') {
            return Promise.resolve({ ok: true, status: 200, json: async () => arrival })
          }
          const isFirstChoice = String(url).endsWith('/edges/10')
          return Promise.resolve({
            ok: !isFirstChoice,
            status: isFirstChoice ? 400 : 200,
            json: async () => ({ ...shortcut, ...JSON.parse(options.body) }),
          })
        })
        vi.stubGlobal('fetch', fetchMock)
        const { result } = await renderLoaded({ edges: [climb, shortcut] })
        act(() => {
          result.current.setLabel(10, 'Climb up')
          result.current.setLabel(11, 'Sneak in')
        })

        let saved
        await act(async () => {
          saved = await result.current.save()
        })

        const puts = fetchMock.mock.calls.filter(([, options]) => options?.method === 'PUT')
        expect(saved).toBe(false)
        expect(puts.map(([url]) => url)).toEqual(['/api/stories/3/edges/10'])
        expect(result.current.isDirty).toBe(true)
        expect(result.current.branches.map(({ label }) => label)).toEqual(['Climb up', 'Sneak in'])
      })
    })
  })
})
