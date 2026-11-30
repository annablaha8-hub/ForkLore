import { act, renderHook } from '@testing-library/react'
import { Awareness } from 'y-protocols/awareness'
import { afterEach, describe, expect, it } from 'vitest'
import { Doc } from 'yjs'

import { useEditingCollaborators } from './useEditingCollaborators'

const awarenesses = []

/** A provider stand-in that only has the awareness state the hook reads. */
function makeProvider() {
  const awareness = new Awareness(new Doc())
  awarenesses.push(awareness)
  return { awareness }
}

/** Adds or removes a remote client's state and announces the change, as the provider would. */
function remoteChange(awareness, clientId, user) {
  act(() => {
    if (user) {
      awareness.states.set(clientId, { user })
    } else {
      awareness.states.delete(clientId)
    }
    awareness.emit('change', [{ added: [clientId], updated: [], removed: [] }, 'remote'])
  })
}

describe('useEditingCollaborators', () => {
  afterEach(() => {
    awarenesses.splice(0).forEach((awareness) => awareness.destroy())
  })

  it('is empty without a provider', () => {
    const { result } = renderHook(() => useEditingCollaborators(null))

    expect(result.current).toEqual([])
  })

  it('lists remote editors with their names and colors', () => {
    const provider = makeProvider()
    const { result } = renderHook(() => useEditingCollaborators(provider))

    remoteChange(provider.awareness, 5, { name: 'bob', color: '#111111' })
    remoteChange(provider.awareness, 6, { name: 'carol', color: '#222222' })

    expect(result.current).toEqual([
      { clientId: 5, name: 'bob', color: '#111111' },
      { clientId: 6, name: 'carol', color: '#222222' },
    ])
  })

  it('leaves out the current user', () => {
    const provider = makeProvider()
    const { result } = renderHook(() => useEditingCollaborators(provider))

    provider.awareness.setLocalStateField('user', { name: 'me', color: '#333333' })
    remoteChange(provider.awareness, 5, { name: 'bob', color: '#111111' })

    expect(result.current.map(({ name }) => name)).toEqual(['bob'])
  })

  it('lists a person with two tabs open once', () => {
    const provider = makeProvider()
    const { result } = renderHook(() => useEditingCollaborators(provider))

    remoteChange(provider.awareness, 5, { name: 'bob', color: '#111111' })
    remoteChange(provider.awareness, 9, { name: 'bob', color: '#111111' })

    expect(result.current).toHaveLength(1)
  })

  it('ignores clients that have not announced a name', () => {
    const provider = makeProvider()
    const { result } = renderHook(() => useEditingCollaborators(provider))

    act(() => {
      provider.awareness.states.set(7, {})
      provider.awareness.emit('change', [{ added: [7], updated: [], removed: [] }, 'remote'])
    })

    expect(result.current).toEqual([])
  })

  it('removes an editor who disconnects', () => {
    const provider = makeProvider()
    const { result } = renderHook(() => useEditingCollaborators(provider))
    remoteChange(provider.awareness, 5, { name: 'bob', color: '#111111' })

    remoteChange(provider.awareness, 5, null)

    expect(result.current).toEqual([])
  })

  it('stops listening when it unmounts', () => {
    const provider = makeProvider()
    const { unmount } = renderHook(() => useEditingCollaborators(provider))

    unmount()

    expect(provider.awareness.listeners?.get('change')?.size ?? 0).toBe(0)
  })
})