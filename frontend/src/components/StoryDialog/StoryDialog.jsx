import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from '@mui/material'
import { useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import { createStory, updateStory } from '../../services/api'
import './StoryDialog.css'

// Longest title the server accepts
const MAX_TITLE_LENGTH = 1000

/**
 * Dialog with a form for creating a story or editing an existing one.
 *
 * With no story it creates one (title, description, visibility). With a story it edits it
 * (title, description, status), starting from the story's current values. The form only reads the
 * story when it first mounts, so the parent should mount it only while it is open and give it a
 * key that changes with the story. Calls onSaved with the saved story, then onClose.
 *
 * @param open whether the dialog is visible
 * @param story the story to edit, or null to create a new one
 * @param onClose called when the dialog is dismissed or after a successful save
 * @param onSaved called with the story the server returned
 */
function StoryDialog({ open, story = null, onClose, onSaved }) {
  const isEditing = story != null
  const [title, setTitle] = useState(story?.title ?? '')
  const [description, setDescription] = useState(story?.description ?? '')
  const [visibility, setVisibility] = useState('PRIVATE')
  const [status, setStatus] = useState(story?.status ?? 'DRAFT')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const { user } = useAuth()

  // Puts the form back to where it started: empty when creating, the story's values when editing
  const resetForm = () => {
    setTitle(story?.title ?? '')
    setDescription(story?.description ?? '')
    setVisibility('PRIVATE')
    setStatus(story?.status ?? 'DRAFT')
    setError('')
  }

  // Closes the dialog and clears the form, unless a request is still in flight
  const handleClose = () => {
    if (isSubmitting) {
      return
    }
    resetForm()
    onClose()
  }

  // Creates or updates the story, tells the parent about the result and closes, or shows the
  // error if the request failed
  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const saved = isEditing
        ? await updateStory(user.id, story.id, { title, description, status })
        : await createStory(user.id, { title, description, visibility })
      resetForm()
      onSaved(saved)
      onClose()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to save the story. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit}>
        <DialogTitle>{isEditing ? 'Edit Story' : 'Create Story'}</DialogTitle>
        <DialogContent className="story-dialog-fields">
          <TextField
            required
            autoFocus
            id="story-title"
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={isSubmitting}
            slotProps={{ htmlInput: { maxLength: MAX_TITLE_LENGTH } }}
          />
          <TextField
            id="story-description"
            label="Description"
            multiline
            minRows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            disabled={isSubmitting}
          />
          {isEditing ? (
            <TextField
              select
              id="story-status"
              label="Status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              disabled={isSubmitting}
            >
              <MenuItem value="DRAFT">Draft</MenuItem>
              <MenuItem value="PUBLISHED">Published</MenuItem>
              <MenuItem value="ARCHIVED">Archived</MenuItem>
            </TextField>
          ) : (
            <TextField
              select
              id="story-visibility"
              label="Visibility"
              value={visibility}
              onChange={(event) => setVisibility(event.target.value)}
              disabled={isSubmitting}
            >
              <MenuItem value="PRIVATE">Private</MenuItem>
              <MenuItem value="PUBLIC">Public</MenuItem>
              <MenuItem value="UNLISTED">Unlisted</MenuItem>
            </TextField>
          )}
          {error && <p role="alert">{error}</p>}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : isEditing ? 'Save' : 'Create'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default StoryDialog