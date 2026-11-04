import { useEffect, useState } from 'react'

import { getStory } from '../../services/api'

/**
 * Loads one story's details.
 *
 * @param storyId id from the route. The page is loading until the stored result is for this id.
 * @returns story (null until loaded or if the request failed), error, and isLoading
 */
export function useStory(storyId) {
  const [loaded, setLoaded] = useState(null) // Null until the request for this story finishes.
  const isCurrent = loaded?.storyId === storyId

  useEffect(() => {
    let ignore = false // Drop the response if this story was left before it arrived.
    getStory(storyId)
      .then((story) => {
        if (!ignore) {
          setLoaded({ storyId, story, error: '' })
        }
      })
      .catch((requestError) => {
        if (!ignore) {
          setLoaded({
            storyId,
            story: null,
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
    error: isCurrent ? loaded.error : '',
    isLoading: !isCurrent,
  }
}
