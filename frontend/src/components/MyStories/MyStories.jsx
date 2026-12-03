import AddIcon from '@mui/icons-material/Add'
import { Alert, Box, Button, Chip, Typography } from '@mui/material'
import { useEffect, useState } from 'react'
import { Link as RouterLink, Navigate } from 'react-router'

import { useAuth } from '../../auth/useAuth'
import { getStories } from '../../services/api'
import DeleteStoryDialog from '../DeleteStoryDialog/DeleteStoryDialog'
import OptionsPopUp from '../OptionsPopUp/OptionsPopUp'
import PageLayout from '../PageLayout/PageLayout'
import StoryCard from '../StoryCard/StoryCard'
import StoryStatus from '../StoryCard/StoryStatus'
import StoryVisibility from '../StoryCard/StoryVisibility'
import StoryDialog from '../StoryDialog/StoryDialog'
import HelpButton from '../HelpButton/HelpButton'
import HelpContent from '../HelpDialog/HelpContent.jsx'
import HelpDialog from '../HelpDialog/HelpDialog'
import { HELP_CONTENT } from '../HelpDialog/helpContent'

/** The line under a story's title: "Owner", or who shared it and in which role. */
function describeRole(role = '') {
  const label = role.charAt(0).toUpperCase() + role.slice(1)
  return role === 'owner' ? label : `Shared with you · ${label}`
}

/**
 * My stories home page. Shows a "Create story" button and cards for the stories the logged-in
 * user owns or collaborates on, and lets them create and edit stories.
 */
function MyStories() {
  const { user } = useAuth()
  // Stories are stored with the id of the user they belong to, so a different user logging in
  // never sees the previous user's list while their own is loading
  const [loaded, setLoaded] = useState({ userId: null, stories: [], error: '' })
  // null = closed, { story: null } = creating, { story } = editing that story
  const [dialog, setDialog] = useState(null)
  const [isHelpOpen, setIsHelpOpen] = useState(false)
  // The story waiting for delete confirmation, or null when nothing is being deleted
  const [storyToDelete, setStoryToDelete] = useState(null)

  // Loads the user's stories whenever the logged-in user changes
  useEffect(() => {
    if (!user) {
      return
    }

    let ignore = false
    getStories(user.id)
      .then((loadedStories) => {
        if (!ignore) {
          setLoaded({ userId: user.id, stories: loadedStories, error: '' })
        }
      })
      .catch((requestError) => {
        if (!ignore) {
          setLoaded({
            userId: user.id,
            stories: [],
            error: requestError instanceof Error ? requestError.message : 'Unable to load stories.',
          })
        }
      })

    return () => {
      ignore = true
    }
  }, [user])

  // Only logged-in users have stories of their own; others (including right after logging out)
  // go to the home page
  if (!user) {
    return <Navigate to="/" replace />
  }

  const isCurrentUser = loaded.userId === user.id
  const stories = isCurrentUser ? loaded.stories : []
  const loadError = isCurrentUser ? loaded.error : ''
  const storyCountLabel = `${stories.length} ${stories.length === 1 ? 'story' : 'stories'}`

  // Called with the story the server returned after a create or an edit
  const handleSaved = (saved) => {
    const isKnown = stories.some((s) => s.id === saved.id)
    setLoaded({
      userId: user.id,
      stories: isKnown ? stories.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...stories],
      error: '',
    })
  }

  // Called with the id of a story the server has deleted
  const handleDeleted = (storyId) => {
    setLoaded({ userId: user.id, stories: stories.filter((s) => s.id !== storyId), error: '' })
  }

  return (
    <PageLayout
      title="My stories"
      titleAdornment={stories.length > 0 && <Chip label={storyCountLabel} />}
      subtitle="Pick up where you left off, or start a new tale."
      actions={(
        <>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setDialog({ story: null })}>
            Create story
          </Button>
          <HelpButton onClick={() => setIsHelpOpen(true)} />
        </>
      )}
    >
      {loadError && <Alert severity="error">{loadError}</Alert>}

      {!loadError && stories.length === 0 && (
        <Box className="empty-state">
          <Typography variant="h6" component="p">
            No stories yet
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Click "Create story" to start your first one.
          </Typography>
        </Box>
      )}

      <Box className="story-grid">
        {stories.map((story) => (
          <StoryCard
            key={story.id}
            story={story}
            to={`/stories/${story.id}`}
            meta={describeRole(story.role)}
            footer={(
              <>
                <Box className="story-card-facts">
                  <StoryStatus status={story.status} />
                  <StoryVisibility visibility={story.visibility} />
                </Box>
                <Button
                  component={RouterLink}
                  to={`/stories/${story.id}/read`}
                  state={{ title: story.title }}
                  size="small"
                >
                  Read
                </Button>
                {['owner', 'editor'].includes(story.role) && (
                  <OptionsPopUp
                    story={story}
                    onEdit={() => setDialog({ story })}
                    onDelete={() => setStoryToDelete(story)}
                  />
                )}
              </>
            )}
          />
        ))}
      </Box>

      {dialog && (
        <StoryDialog
          key={dialog.story?.id ?? 'new'}
          open
          story={dialog.story}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      <DeleteStoryDialog
        story={storyToDelete}
        onClose={() => setStoryToDelete(null)}
        onDeleted={handleDeleted}
      />
      <HelpDialog
        open={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        title="My stories"
      >
        <HelpContent content={HELP_CONTENT.myStories} />
      </HelpDialog>
    </PageLayout>
  )
}

export default MyStories
