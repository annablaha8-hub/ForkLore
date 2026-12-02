import { Alert, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import { useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import { deleteStory } from '../../services/api'

/**
 * Asks the owner to confirm before a story is deleted. Deleting also removes every chapter and
 * choice in the story, and cannot be undone.
 *
 * @param story the story to delete, or null when the dialog is closed
 * @param onClose called when the dialog is dismissed or after a successful delete
 * @param onDeleted called with the deleted story's id once the server confirms
 */
function DeleteStoryDialog({ story, onClose, onDeleted }) {
  const { user } = useAuth()
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState('')

  // Clears any error and closes, unless the delete is still in flight
  const handleClose = () => {
    if (isDeleting) {
      return
    }
    setError('')
    onClose()
  }

  const handleDelete = async () => {
    setError('')
    setIsDeleting(true)
    try {
      await deleteStory(user.id, story.id)
      onDeleted(story.id)
      onClose()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to delete the story.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <Dialog open={story != null} onClose={handleClose} fullWidth maxWidth="xs">
      <DialogTitle>Delete story?</DialogTitle>
      <DialogContent className="form-stack">
        <DialogContentText>
          {`"${story?.title ?? ''}" and all of its chapters will be deleted. This cannot be undone.`}
        </DialogContentText>
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={isDeleting}>Cancel</Button>
        <Button color="error" variant="contained" onClick={handleDelete} disabled={isDeleting}>
          {isDeleting ? 'Deleting...' : 'Delete'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default DeleteStoryDialog
