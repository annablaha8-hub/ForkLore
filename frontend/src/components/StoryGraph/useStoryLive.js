import { HocuspocusProvider } from '@hocuspocus/provider'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Doc } from 'yjs'

import { getAccessToken } from '../../auth/accessToken'
import { collaboratorColor } from '../NodeEditor/collaboratorColor'

/**
 * Keeps one live connection per story open and shares who is looking at which chapter.
 *
 * @param storyId the story being viewed
 * @param user the logged-in user, or null (no connection is made)
 * @param activeNodeId the chapter this user is looking at
 * @returns collaborators ([{ userId, name, color, nodeIds }], the current user left out and one
 *   person with several tabs listed once) and viewersByNode (a Map from chapter id to the people
 *   looking at it)
 */
export function useStoryLive(storyId, user, activeNodeId, onStoryEvent) {
  const [provider, setProvider] = useState(null)
  const [states, setStates] = useState([])
  const userId = user?.id
  const username = user?.username
  const handlerRef = useRef(onStoryEvent)

  useEffect(() => {
    if (userId == null || storyId == null) {
      return undefined
    }
    const document = new Doc()
    const created = new HocuspocusProvider({
      url: import.meta.env.VITE_COLLAB_URL ?? 'ws://localhost:1234',
      name: `story-${storyId}-live`,
      document,
      token: () => getAccessToken(),
      onStateless: ({ payload }) => {
        try {
            handlerRef.current?.(JSON.parse(payload))
        } catch {
            // Ignore messages that are not ours.
        }
      },
    })
    const refresh = () => {
      const { awareness } = created
      setStates([...awareness.getStates()].filter(([clientId]) => clientId !== awareness.clientID)
        .map(([, state]) => state))
    }
    created.awareness.on('change', refresh)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProvider(created)
    return () => {
      created.awareness.off('change', refresh)
      created.destroy()
      document.destroy()
      setProvider(null)
      setStates([])
    }
  }, [storyId, userId])

  // Announce who we are, and move to the new chapter whenever it changes.
  useEffect(() => {
    provider?.awareness.setLocalState({
      user: { id: userId, name: username, color: collaboratorColor(username) },
      nodeId: activeNodeId ?? null,
    })
  }, [provider, userId, username, activeNodeId])

  useEffect(() => { 
    handlerRef.current = onStoryEvent 
  }, [onStoryEvent])

  const collaborators = useMemo(() => {
    const byUser = new Map()
    for (const state of states) {
      const person = state?.user
      if (!person?.name) continue
      const entry = byUser.get(person.id) ?? { userId: person.id, name: person.name, color: person.color, nodeIds: [] }
      if (state.nodeId != null && !entry.nodeIds.includes(state.nodeId)) entry.nodeIds.push(state.nodeId)
      byUser.set(person.id, entry)
    }
    return [...byUser.values()]
  }, [states])

  const viewersByNode = useMemo(() => {
    const map = new Map()
    for (const person of collaborators) {
      for (const nodeId of person.nodeIds) map.set(nodeId, [...(map.get(nodeId) ?? []), person])
    }
    return map
  }, [collaborators])

  return { collaborators, viewersByNode }
}