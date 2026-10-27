import { useCallback, useEffect, useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import {
  createEdge,
  createNode,
  deleteNode,
  getEdges,
  getNodes,
  updateNode,
} from '../../services/api'

const EMPTY_NODES = []
const EMPTY_EDGES = []

/**
 * Loads a story's chapters and choices and keeps graph mutations in sync.
 *
 * @param storyId id from the route. The page is loading until the stored result is for this id,
 *   which covers the first visit and a switch to another story.
 * @returns chapters, choices, error, isLoading, and graph mutation functions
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

  /**
   * Allows editing an existing chapter in the story graph. Any chapter can be edited, but only 
   * the title can be changed. 
   * @param {string} nodeId - The ID of the chapter to edit.
   * @param {{ title: string }} changes - The changes to apply to the chapter.
   * @returns The updated chapter node.
   */
  const editChapter = useCallback(async (nodeId, { title }) => {
    if (!user) {
      throw new Error('Log in to edit a chapter.')
    }
    const nodeToEdit = nodes.find((node) => node.id === nodeId)
    if (!nodeToEdit) {
      throw new Error('Chapter not found.')
    }

    const updated = await updateNode(storyId, nodeId, { title, content: nodeToEdit.content })
    setLoaded((current) => current?.storyId === storyId
      ? {
          ...current,
          nodes: current.nodes.map((node) => node.id === nodeId ? updated : node),
        }
      : current)
    return updated
  }, [nodes, storyId, user])

  /**
   * Allows removing a chapter from the story graph.
   * @param {string} nodeId - The ID of the chapter to remove.
   * @throws {Error} If the chapter is the start chapter or has child chapters.
   */
  const removeChapter = useCallback(async (nodeId) => {
    if (!user) {
      throw new Error('Log in to delete a chapter.')
    }
    const isStart = !edges.some((edge) => edge.toNodeId === nodeId)
    const hasChildren = edges.some((edge) => edge.fromNodeId === nodeId)
    if (isStart || hasChildren) {
      throw new Error('Only non-start leaf chapters can be deleted.')
    }

    await deleteNode(storyId, nodeId)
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
   * Allows connecting two chapters in the story graph by creating an edge between them.
   * @param {{ fromNodeId: string, toNodeId: string, label: string }} params - The parameters for the connection.
   * @returns The created edge.
   * @throws {Error} If the source or destination chapter does not exist, if the chapters are the same, if the destination
   * chapter already has an incoming choice, or if the chapters are already connected.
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

    const created = await createEdge(storyId, { fromNodeId, toNodeId, label })
    setLoaded((current) => current?.storyId === storyId
      ? { ...current, edges: [...current.edges, created] }
      : current)
    return created
  }, [edges, nodes, storyId, user])

  return {
    nodes,
    edges,
    error,
    isLoading: !isCurrent,
    addChapter,
    editChapter,
    removeChapter,
    connectChapters,
  }
}
