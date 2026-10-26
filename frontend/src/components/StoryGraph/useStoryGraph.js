import { useCallback, useEffect, useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import { createNode, getEdges, getNodes } from '../../services/api'

/**
 * Loads a story's chapters and choices, and adds a chapter.
 * fromNodeId is null only when the story has no chapters yet. That call creates the start chapter.
 */
export function useStoryGraph(storyId) {
  const { user } = useAuth()
  // Null until the request for this story finishes. A different storyId means that request
  // is still in flight, so loading falls out of the comparison instead of a setState in the effect.
  const [loaded, setLoaded] = useState(null)
  const isCurrent = loaded?.storyId === storyId
  const nodes = isCurrent ? loaded.nodes : []
  const edges = isCurrent ? loaded.edges : []
  const error = isCurrent ? loaded.error : ''

  useEffect(() => {
    let ignore = false
    Promise.all([getNodes(storyId), getEdges(storyId)])
      .then(([loadedNodes, loadedEdges]) => {
        if (!ignore) {
          setLoaded({ storyId, nodes: loadedNodes, edges: loadedEdges, error: '' })
        }
      })
      .catch((requestError) => {
        if (!ignore) {
          setLoaded({
            storyId,
            nodes: [],
            edges: [],
            error: requestError instanceof Error ? requestError.message : 'Unable to load the story.',
          })
        }
      })
    return () => {
      ignore = true
    }
  }, [storyId])

  const addChapter = useCallback(async ({ fromNodeId, title, content, label }) => {
    if (!user) {
      throw new Error('Log in to add a chapter.')
    }
    const isOpeningChapter = nodes.length === 0
    if (isOpeningChapter && fromNodeId != null) {
      throw new Error('The opening chapter does not branch from another chapter.')
    }
    if (!isOpeningChapter && fromNodeId == null) {
      throw new Error('A new chapter must branch from an existing chapter.')
    }

    const created = await createNode(storyId, {
      authorId: user.id,
      title,
      content: content ?? '',
      fromNodeId,
      label,
    })
    setLoaded((current) => {
      const currentNodes = current?.storyId === storyId ? current.nodes : []
      const currentEdges = current?.storyId === storyId ? current.edges : []
      return {
        storyId,
        nodes: [...currentNodes, created.node],
        edges: created.edge ? [...currentEdges, created.edge] : currentEdges,
        error: '',
      }
    })
    return created
  }, [nodes.length, storyId, user])

  return { nodes, edges, error, isLoading: !isCurrent, addChapter }
}
