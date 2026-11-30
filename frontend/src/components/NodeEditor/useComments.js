import { useCallback, useEffect, useState } from 'react'

import { createComment, getComments, resolveComment } from '../../services/api'

/**
 * Loads the unresolved comments on a chapter and lets the editor add or resolve them.
 *
 * @param storyId the story the chapter belongs to
 * @param nodeId the chapter, or null when none is open
 * @returns comments, isLoading, error, add and resolve
 */
export function useComments(storyId, nodeId) {
  const [loaded, setLoaded] = useState(null)
  const key = nodeId == null ? null : `${storyId}:${nodeId}`
  const isCurrent = key != null && loaded?.key === key

  useEffect(() => {
    if (key == null) {
      return undefined
    }
    let ignore = false
    getComments(storyId, nodeId)
      .then((comments) => {
        if (!ignore) {
          setLoaded({ key, comments, error: '' })
        }
      })
      .catch((requestError) => {
        if (!ignore) {
          setLoaded({
            key,
            comments: [],
            error: requestError instanceof Error ? requestError.message : 'Unable to load comments.',
          })
        }
      })
    return () => {
      ignore = true
    }
  }, [key, storyId, nodeId])

  const add = useCallback(async (fields) => {
    const saved = await createComment(storyId, nodeId, fields)
    setLoaded((current) => (
      current?.key === key
        ? { ...current, comments: [...current.comments, saved] }
        : current
    ))
    return saved
  }, [storyId, nodeId, key])

  const resolve = useCallback(async (commentId) => {
    await resolveComment(storyId, nodeId, commentId)
    setLoaded((current) => (
      current?.key === key
        ? { ...current, comments: current.comments.filter((comment) => comment.id !== commentId) }
        : current
    ))
  }, [storyId, nodeId, key])

  return {
    comments: isCurrent ? loaded.comments : [],
    isLoading: key != null && !isCurrent,
    error: isCurrent ? loaded.error : '',
    add,
    resolve,
  }
}
