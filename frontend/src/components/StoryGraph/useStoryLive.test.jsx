import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { providers } = vi.hoisted(() => ({ providers: [] }))
vi.mock('@hocuspocus/provider', async () => {
  const { Awareness } = await import('y-protocols/awareness')
  return {
    HocuspocusProvider: class {
      constructor({ document, name }) {
        this.name = name
        this.awareness = new Awareness(document)
        providers.push(this)
      }
      destroy() { this.awareness.destroy() }
    },
  }
})
import { useStoryLive } from './useStoryLive'

const remote = (awareness, clientId, state) => act(() => {
  awareness.states.set(clientId, state)
  awareness.emit('change', [{ added: [clientId], updated: [], removed: [] }, 'remote'])
})

describe('useStoryLive', () => {
  beforeEach(() => { providers.length = 0 })

  it('connects to the story live document and announces the user and chapter', async () => {
    renderHook(() => useStoryLive('3', { id: 7, username: 'alice' }, 2))
    await waitFor(() => expect(providers[0].awareness.getLocalState()).toMatchObject({
      user: { id: 7, name: 'alice' }, nodeId: 2 }))
    expect(providers[0].name).toBe('story-3-live')
  })

  it('does not connect without a user', () => {
    renderHook(() => useStoryLive('3', null, 2))
    expect(providers).toHaveLength(0)
  })

  it('updates the announced chapter when the user switches chapters', async () => {
    const { rerender } = renderHook(({ node }) => useStoryLive('3', { id: 7, username: 'alice' }, node),
      { initialProps: { node: 1 } })
    await waitFor(() => expect(providers[0].awareness.getLocalState().nodeId).toBe(1))
    rerender({ node: 2 })
    await waitFor(() => expect(providers[0].awareness.getLocalState().nodeId).toBe(2))
  })

  it('lists others, groups them by chapter, merges tabs and drops them when they leave', async () => {
    const { result } = renderHook(() => useStoryLive('3', { id: 7, username: 'alice' }, 1))
    await waitFor(() => expect(providers).toHaveLength(1))
    const { awareness } = providers[0]
    remote(awareness, 10, { user: { id: 8, name: 'bob', color: '#111' }, nodeId: 1 })
    remote(awareness, 11, { user: { id: 8, name: 'bob', color: '#111' }, nodeId: 2 })

    expect(result.current.collaborators).toEqual([
      { userId: 8, name: 'bob', color: '#111', nodeIds: [1, 2] }])
    expect(result.current.viewersByNode.get(2)).toHaveLength(1)

    act(() => {
      awareness.states.delete(10); awareness.states.delete(11)
      awareness.emit('change', [{ added: [], updated: [], removed: [10, 11] }, 'remote'])
    })
    expect(result.current.collaborators).toEqual([])
  })
})