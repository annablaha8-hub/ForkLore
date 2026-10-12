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
import { createStory } from '../../services/api'
import './CreateStoryDialog.css'

/**
 * Dialog with a form for creating a new story owned by the logged-in user.
 * Calls onCreated with the new story after the server accepts it, and onClose when dismissed.
 */
function CreateStoryDialog({ open, onClose, onCreated }) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [visibility, setVisibility] = useState('PRIVATE')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const { user } = useAuth()

  // Clears the form so the next time the dialog opens it starts empty
  const resetForm = () => {
    setTitle('')
    setDescription('')
    setVisibility('PRIVATE')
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

  // This is called when the form is submitted. It creates the story, tells the parent about it
  // and closes the dialog, or shows the error if the request failed
  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)

    try {
      const story = await createStory(user.id, { title, description, visibility })
      resetForm()
      onCreated(story)
      onClose()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to create the story. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
      <form className="create-story-form" onSubmit={handleSubmit}>
        <DialogTitle>Create Story</DialogTitle>
        <DialogContent className="create-story-fields">
          <TextField
            required
            autoFocus
            id="story-title"
            label="Title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={isSubmitting}
            slotProps={{ htmlInput: { maxLength: 1000 } }}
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
          {error && <p role="alert">{error}</p>}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? 'Creating...' : 'Create'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default CreateStoryDialog
