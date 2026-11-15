import { useEffect, useState } from 'react'

import { getGraph, getNode, getStory } from '../../services/api'

/**
 * Loads what the reader needs for a whole story: its details and every chapter title and choice.
 *
 * @param storyId id from the route. The reader is loading until the stored result is for this id.
 * @returns story, nodes (id and title only), edges, error, and isLoading
 */
export function useStoryReader(storyId) {
  const [loaded, setLoaded] = useState(null) // Null until the requests for this story finish.
  const isCurrent = loaded?.storyId === storyId

  useEffect(() => {
    let ignore = false // Drop the response if this story was left before it arrived.
    Promise.all([getStory(storyId), getGraph(storyId)])
      .then(([story, graph]) => {
        if (!ignore) {
          setLoaded({ storyId, story, nodes: graph.nodes, edges: graph.edges, error: '' })
        }
      })
      .catch((requestError) => {
        if (!ignore) {
          setLoaded({
            storyId,
            story: null,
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

  return {
    story: isCurrent ? loaded.story : null,
    nodes: isCurrent ? loaded.nodes : [],
    edges: isCurrent ? loaded.edges : [],
    error: isCurrent ? loaded.error : '',
    isLoading: !isCurrent,
  }
}

/**
 * Loads one chapter's text. Each chapter is fetched when the reader opens it.
 *
 * @param storyId the story the chapter belongs to
 * @param nodeId the chapter to load, or null when there is nothing to load
 * @returns chapter (null until loaded or if the request failed), error, and isLoading
 */
export function useChapter(storyId, nodeId) {
  const [loaded, setLoaded] = useState(null)
  const key = `${storyId}:${nodeId}`
  const isCurrent = loaded?.key === key

  useEffect(() => {
    if (nodeId == null) {
      return undefined
    }
    let ignore = false
    getNode(storyId, nodeId)
      .then((chapter) => {
        if (!ignore) {
          setLoaded({ key, chapter, error: '' })
        }
      })
      .catch((requestError) => {
        if (!ignore) {
          setLoaded({
            key,
            chapter: null,
            error: requestError instanceof Error ? requestError.message : 'Unable to load the chapter.',
          })
        }
      })
    return () => {
      ignore = true
    }
  }, [key, storyId, nodeId])

  return {
    chapter: isCurrent ? loaded.chapter : null,
    error: isCurrent ? loaded.error : '',
    isLoading: nodeId != null && !isCurrent,
  }
}
