import { useCallback, useEffect, useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import { createNode, getEdges, getNodes } from '../../services/api'

/**
 * Loads a story's chapters and choices, and adds a chapter.
 * fromNodeId is null only when the story has no chapters yet. That call creates the start chapter.
 */
export function useStoryGraph(storyId) {
  const { user } = useAuth()
  const [nodes, setNodes] = useState([])
  const [edges, setEdges] = useState([])
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let ignore = false
    setIsLoading(true)
    Promise.all([getNodes(storyId), getEdges(storyId)])
      .then(([loadedNodes, loadedEdges]) => {
        if (!ignore) {
          setNodes(loadedNodes)
          setEdges(loadedEdges)
          setError('')
        }
      })
      .catch((requestError) => {
        if (!ignore) {
          setNodes([])
          setEdges([])
          setError(requestError instanceof Error ? requestError.message : 'Unable to load the story.')
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsLoading(false)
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
    setNodes((current) => [...current, created.node])
    if (created.edge) {
      setEdges((current) => [...current, created.edge])
    }
    return created
  }, [nodes.length, storyId, user])

  return { nodes, edges, error, isLoading, addChapter }
}
