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
import { updateStory } from '../../services/api'
import './EditStoryDialog.css'

/**
 * Dialog with a form for editing a story's title, description and status. The form starts with
 * the story's current values, so the parent should give it a key of the story id to reset it when
 * a different story is edited. Calls onUpdated with the saved story, then onClose.
 */
function EditStoryDialog({ open, story, onClose, onUpdated }) {
  const [title, setTitle] = useState(story.title)
  const [description, setDescription] = useState(story.description ?? '')
  const [status, setStatus] = useState(story.status)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const { user } = useAuth()

  // Closes the dialog unless a request is still in flight
  const handleClose = () => {
    if (isSubmitting) {
      return
    }
    onClose()
  }

  // Saves the changes, tells the parent about the updated story and closes, or shows the error
  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const updated = await updateStory(user.id, story.id, { title, description, status })
      onUpdated(updated)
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
        <DialogTitle>Edit Story</DialogTitle>
        <DialogContent className="edit-story-fields">
          <TextField
            required
            autoFocus
            id="edit-story-title"
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={isSubmitting}
            slotProps={{ htmlInput: { maxLength: 1000 } }}
          />
          <TextField
            id="edit-story-description"
            label="Description"
            multiline
            minRows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            disabled={isSubmitting}
          />
          <TextField
            select
            id="edit-story-status"
            label="Status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            disabled={isSubmitting}
          >
            <MenuItem value="DRAFT">Draft</MenuItem>
            <MenuItem value="PUBLISHED">Published</MenuItem>
            <MenuItem value="ARCHIVED">Archived</MenuItem>
          </TextField>
          {error && <p role="alert">{error}</p>}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default EditStoryDialog