import SearchIcon from '@mui/icons-material/Search'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material'
import { useEffect, useState } from 'react'
import { Navigate, useSearchParams } from 'react-router'

import { useAuth } from '../../auth/useAuth'
import PageLayout from '../PageLayout/PageLayout'
import StoryCard from '../StoryCard/StoryCard'
import TagFilter from '../TagFilter/TagFilter'
import HelpButton from '../HelpButton/HelpButton'
import HelpContent from '../HelpDialog/HelpContent.jsx'
import HelpDialog from '../HelpDialog/HelpDialog'
import { HELP_CONTENT } from '../HelpDialog/helpContent'
import { useDebouncedValue } from './useDebouncedValue'
import { useDiscovery } from './useDiscovery'
import './Discovery.css'

// How long the search text must stay unchanged before the stories are searched
const SEARCH_DELAY_MS = 300

/**
 * Discovery page for public, published stories, newest first. Story cards open the reader. The
 * page supports loading more results, and shows loading, empty and error states. Search covers
 * titles and descriptions after a short pause and works together with the tag filter. Both are
 * kept in the URL (?q=dragon&tags=a), so a filtered view can be shared or refreshed.
 */
function Discovery() {
  const { user } = useAuth()
  if (!user) {
    return <Navigate to="/" replace />
  }

  return <DiscoveryContent user={user} />
}

function DiscoveryContent({ user }) {
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedTags = searchParams.getAll('tags')
  const query = searchParams.get('q') ?? ''
  // What is in the search box right now, which runs ahead of the URL while the user is typing
  const [searchText, setSearchText] = useState(query)
  const debouncedSearchText = useDebouncedValue(searchText, SEARCH_DELAY_MS)
  const { stories, hasMore, isLoading, error, loadMore } = useDiscovery({
    query,
    tags: selectedTags,
  })

  // Once typing pauses, puts the search text in the URL, keeping the selected tags
  useEffect(() => {
    const text = debouncedSearchText.trim()
    if (text === query) {
      return
    }
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (text) {
        next.set('q', text)
      } else {
        next.delete('q')
      }
      return next
    }, { replace: true })
    // Only a change in what the user typed should update the URL
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearchText])

  // Puts the chosen tags in the URL, keeping any other search options that are there
  const handleTagsChange = (tags) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('tags')
      tags.forEach((tag) => next.append('tags', tag))
      return next
    })
  }

  const isFiltered = Boolean(query) || selectedTags.length > 0

  return (
    <PageLayout
      title="Discover stories"
      subtitle={`Welcome ${user.username}! Find a story to read, or head to My stories to write your own.`}
      actions={<HelpButton onClick={() => setIsHelpOpen(true)} />}
    >
      <Box className="discovery-toolbar">
        <TextField
          type="search"
          placeholder="Search by title or description"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          className="discovery-search"
          slotProps={{
            htmlInput: { 'aria-label': 'Search stories' },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
        <TagFilter selectedTags={selectedTags} onChange={handleTagsChange} />
      </Box>

      {error && (
        <Alert
          severity="error"
          className="discovery-error"
          action={<Button color="inherit" size="small" onClick={loadMore}>Try again</Button>}
        >
          {error}
        </Alert>
      )}

      {!isLoading && !error && stories.length === 0 && (
        <Box className="empty-state">
          <Typography variant="h6" component="p">
            {isFiltered ? 'No stories match your search' : 'No stories to discover yet'}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {isFiltered
              ? 'Try different words or remove a tag to see more stories.'
              : 'Public stories will show up here as soon as authors publish them.'}
          </Typography>
        </Box>
      )}

      <Box className="story-grid">
        {stories.map((story) => (
          <StoryCard
            key={story.id}
            story={story}
            to={`/stories/${story.id}/read`}
            meta={`by ${story.ownerUsername}`}
          />
        ))}
      </Box>

      {isLoading && (
        <Box className="list-status">
          <CircularProgress size={28} aria-label="Loading stories" />
        </Box>
      )}

      {hasMore && !isLoading && (
        <Box className="list-status">
          <Button variant="outlined" onClick={loadMore}>
            Load more
          </Button>
        </Box>
      )}
      <HelpDialog
        open={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        title="Discover stories"
      >
        <HelpContent content={HELP_CONTENT.discover} />
      </HelpDialog>
    </PageLayout>
  )
}

export default Discovery
