import { useCallback, useEffect, useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import {
  createEdge,
  createNode,
  deleteNode,
  getGraph,
} from '../../services/api'

const EMPTY_NODES = []
const EMPTY_EDGES = []

/**
 * Loads a story's chapters and choices and applies graph mutations and editor saves.
 *
 * @param storyId id from the route. The page is loading until the stored result is for this id,
 *   which covers the first visit and a switch to another story.
 * @returns chapters, choices, loading and error state, and graph mutation callbacks
 */
export function useStoryGraph(storyId) {
  const { user } = useAuth()
  const [loaded, setLoaded] = useState(null) // Null until the request for this story finishes.
  // Hide a previous story's chapters while this story's request is still running.
  const isCurrent = loaded?.storyId === storyId
  const nodes = isCurrent ? loaded.nodes : EMPTY_NODES
  const edges = isCurrent ? loaded.edges : EMPTY_EDGES
  const error = isCurrent ? loaded.error : ''

  useEffect(() => {
    let ignore = false // Drop the response if this story was left before it arrived.
    getGraph(storyId)
      .then(({ nodes: loadedNodes, edges: loadedEdges }) => {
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

  /** Deletes a non-start leaf; its incoming choices are removed with it. */
  const removeChapter = useCallback(async (nodeId) => {
    if (!user) {
      throw new Error('Log in to delete a chapter.')
    }
    // Keep the frontend rule aligned with the API: the start and chapters with children are protected.
    const isStart = !edges.some((edge) => edge.toNodeId === nodeId)
    const hasChildren = edges.some((edge) => edge.fromNodeId === nodeId)
    if (isStart || hasChildren) {
      throw new Error('Only non-start leaf chapters can be deleted.')
    }

    await deleteNode(storyId, nodeId, user.id)
    // Update local state only after the server confirms the deletion.
    setLoaded((current) => current?.storyId === storyId
      ? {
          ...current,
          nodes: current.nodes.filter((node) => node.id !== nodeId),
          edges: current.edges.filter(
            (edge) => edge.fromNodeId !== nodeId && edge.toNodeId !== nodeId,
          ),
        }
      : current)
  }, [edges, storyId, user])

  /**
   * Connects existing chapters with a choice. The destination must already have an incoming choice,
   * preserving the graph's single start chapter; duplicate and self-connections are rejected.
   */
  const connectChapters = useCallback(async ({ fromNodeId, toNodeId, label }) => {
    if (!user) {
      throw new Error('Log in to connect chapters.')
    }
    const hasSource = nodes.some((node) => node.id === fromNodeId)
    const hasDestination = nodes.some((node) => node.id === toNodeId)
    const destinationHasIncoming = edges.some((edge) => edge.toNodeId === toNodeId)
    const alreadyConnected = edges.some(
      (edge) => edge.fromNodeId === fromNodeId && edge.toNodeId === toNodeId,
    )
    if (!hasSource || !hasDestination || fromNodeId === toNodeId || !destinationHasIncoming) {
      throw new Error('Choose a different existing chapter that already has an incoming choice.')
    }
    if (alreadyConnected) {
      throw new Error('These chapters are already connected.')
    }

    const created = await createEdge(storyId, { actorId: user.id, fromNodeId, toNodeId, label })
    // Reflect the confirmed edge without reloading chapter content.
    setLoaded((current) => current?.storyId === storyId
      ? { ...current, edges: [...current.edges, created] }
      : current)
    return created
  }, [edges, nodes, storyId, user])

  /** Replaces a chapter with its saved version so the graph shows the new title. */
  const updateChapter = useCallback((updated) => {
    setLoaded((current) => {
      if (current?.storyId !== storyId) {
        return current
      }
      return {
        ...current,
        nodes: current.nodes.map((node) => (node.id === updated.id ? updated : node)),
      }
    })
  }, [storyId])

  /** Replaces a choice with its saved version so the graph shows the new branch text. */
  const updateChoice = useCallback((updated) => {
    setLoaded((current) => {
      if (current?.storyId !== storyId) {
        return current
      }
      return {
        ...current,
        edges: current.edges.map((edge) => (edge.id === updated.id ? updated : edge)),
      }
    })
  }, [storyId])

  return {
    nodes,
    edges,
    error,
    isLoading: !isCurrent,
    addChapter,
    removeChapter,
    connectChapters,
    updateChapter,
    updateChoice,
  }
}
