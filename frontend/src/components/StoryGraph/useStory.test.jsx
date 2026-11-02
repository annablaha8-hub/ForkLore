import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useStory } from './useStory'

describe('useStory', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the story', async () => {
    const story = { id: 4, title: 'Nice Story', startNodeId: 9 }
    const fetchMock = vi.fn(() => Promise.resolve({ ok: true, json: async () => story }))
    vi.stubGlobal('fetch', fetchMock)
    const { result } = renderHook(() => useStory('4'))

    expect(result.current.isLoading).toBe(true)
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.story).toEqual(story)
    expect(result.current.error).toBe('')
    expect(fetchMock).toHaveBeenCalledWith('/api/stories/4', {
      headers: { 'Content-Type': 'application/json' },
    })
  })

  it('reports an error when the story cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: false, status: 404 })))
    const { result } = renderHook(() => useStory('4'))

    await waitFor(() => expect(result.current.isLoading).toBe(false))

    expect(result.current.story).toBeNull()
    expect(result.current.error).toBe('Story not found.')
  })

  it('shows loading again when the story changes', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true, json: async () => ({ id: 1 }) })))
    const { result, rerender } = renderHook(({ id }) => useStory(id), { initialProps: { id: '1' } })
    await waitFor(() => expect(result.current.isLoading).toBe(false))

    rerender({ id: '2' })

    expect(result.current.isLoading).toBe(true)
    expect(result.current.story).toBeNull()
    await waitFor(() => expect(result.current.isLoading).toBe(false))
  })
})
