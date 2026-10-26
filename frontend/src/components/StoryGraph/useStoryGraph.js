import { useCallback, useEffect, useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import { createNode, getEdges, getNodes } from '../../services/api'

/**
 * Loads a story's chapters and choices, and adds a chapter.
 *
 * @param storyId id from the route. The page is loading until the stored result is for this id,
 *   which covers the first visit and a switch to another story.
 * @returns chapters, choices, error, isLoading, and addChapter
 */
export function useStoryGraph(storyId) {
  const { user } = useAuth()
  const [loaded, setLoaded] = useState(null) // Null until the request for this story finishes.
  // Hide a previous story's chapters while this story's request is still running.
  const isCurrent = loaded?.storyId === storyId
  const nodes = isCurrent ? loaded.nodes : []
  const edges = isCurrent ? loaded.edges : []
  const error = isCurrent ? loaded.error : ''

  useEffect(() => {
    let ignore = false // Drop the response if this story was left before it arrived.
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

  /**
   * Creates a chapter. fromNodeId is null only when the story has no chapters yet.
   * content is optional and is stored as an empty string when the caller omits it.
   */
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
