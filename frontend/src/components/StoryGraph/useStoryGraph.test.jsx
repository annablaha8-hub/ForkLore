import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/context'
import { useStoryGraph } from './useStoryGraph'

const alice = { id: 7, username: 'alice' }

function renderGraphHook(user = alice, storyId = 1) {
  return renderHook(() => useStoryGraph(storyId), {
    wrapper: ({ children }) => (
      <AuthContext.Provider value={{ user, setUser: vi.fn() }}>
        {children}
      </AuthContext.Provider>
    ),
  })
}

function stubFetch({ nodes = [], edges = [], created } = {}) {
  const fetchMock = vi.fn((url, options = {}) => {
    const body = options.method === 'POST'
      ? created
      : String(url).includes('/edges') ? edges : nodes
    return Promise.resolve({ ok: true, json: async () => body })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('useStoryGraph', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the chapters and the choices', async () => {
    const nodes = [{ id: 1, title: 'Arrival', content: '' }]
    const edges = []
    const fetchMock = stubFetch({ nodes, edges })
    const { result } = renderGraphHook()

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.nodes).toEqual(nodes)
    expect(result.current.edges).toEqual(edges)
    expect(result.current.error).toBe('')
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/1/nodes', {
      headers: { 'Content-Type': 'application/json' },
    })
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/1/edges', {
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('reports a load failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
    const { result } = renderGraphHook()

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.error).toBe('Story not found.')
    expect(result.current.nodes).toEqual([])
  })

  it('creates the opening chapter with an empty body', async () => {
    const created = { node: { id: 4, title: 'Arrival', content: '' }, edge: null }
    const fetchMock = stubFetch({ created })
    const { result } = renderGraphHook()
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await act(async () => {
      await result.current.addChapter({ fromNodeId: null, title: 'Arrival', label: null })
    })

    expect(result.current.nodes).toEqual([created.node])
    expect(result.current.edges).toEqual([])
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/1/nodes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ authorId: 7, title: 'Arrival', content: '' }),
    })
  })

  it('adds a branch onto the chapter it comes from', async () => {
    const created = {
      node: { id: 2, title: 'Tower', content: '' },
      edge: { id: 10, fromNodeId: 1, toNodeId: 2, label: 'Climb', displayOrder: 0 },
    }
    stubFetch({
      nodes: [{ id: 1, title: 'Arrival', content: '' }],
      created,
    })
    const { result } = renderGraphHook()
    await waitFor(() => expect(result.current.nodes).toHaveLength(1))

    await act(async () => {
      await result.current.addChapter({ fromNodeId: 1, title: 'Tower', label: 'Climb' })
    })

    expect(result.current.nodes.map((node) => node.title)).toEqual(['Arrival', 'Tower'])
    expect(result.current.edges).toEqual([created.edge])
  })

  it('refuses a branch while the story has no chapters', async () => {
    stubFetch()
    const { result } = renderGraphHook()
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await expect(act(async () => {
      await result.current.addChapter({ fromNodeId: 1, title: 'Tower', label: 'Climb' })
    })).rejects.toThrow(/opening chapter/i)
  })

  it('refuses an opening chapter once the story has chapters', async () => {
    stubFetch({ nodes: [{ id: 1, title: 'Arrival', content: '' }] })
    const { result } = renderGraphHook()
    await waitFor(() => expect(result.current.nodes).toHaveLength(1))

    await expect(act(async () => {
      await result.current.addChapter({ fromNodeId: null, title: 'Another', label: null })
    })).rejects.toThrow(/must branch/i)
  })

  it('refuses to add a chapter when nobody is logged in', async () => {
    stubFetch()
    const { result } = renderGraphHook(null)
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    await expect(act(async () => {
      await result.current.addChapter({ fromNodeId: null, title: 'Arrival', label: null })
    })).rejects.toThrow(/log in/i)
  })

  it('replaces a chapter with its saved version', async () => {
    stubFetch({
      nodes: [
        { id: 1, title: 'Arrival', content: '' },
        { id: 2, title: 'Tower', content: '' },
      ],
    })
    const { result } = renderGraphHook()
    await waitFor(() => expect(result.current.nodes).toHaveLength(2))

    act(() => result.current.updateChapter({ id: 2, title: 'Tower (revised)', content: 'Text.' }))

    expect(result.current.nodes).toEqual([
      { id: 1, title: 'Arrival', content: '' },
      { id: 2, title: 'Tower (revised)', content: 'Text.' },
    ])
  })
})
