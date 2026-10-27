import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import { useState } from 'react'

/**
 * Dialog for editing an existing chapter in the story graph.
 * @param {*} param0 props - The component props.
 * @param {*} param0.node - The existing chapter node to be edited.
 * @param {*} param0.onClose - Callback function to close the dialog.
 * @param {*} param0.onSubmit - Callback function to handle form submission.
 * @returns the rendered dialog component for editing an existing chapter in the story graph.
 */
function EditNodeDialog({ node, onClose, onSubmit }) {
  // State for the chapter title, submission status, and error message.
  const [title, setTitle] = useState(node?.title ?? '')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')


  /**
   * Handles the closing of the dialog, ensuring that it only closes if the form is not 
   * currently being submitted.
   */
  const handleClose = () => {
    if (!isSubmitting) {
      onClose()
    }
  }
  
  /**
   * Handles the form submission for editing the chapter by calling the onSubmit prop with the updated title.
   * @param {Event} event - The form submission event.
   */
  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      await onSubmit({ title })
      onClose()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to edit the chapter.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={Boolean(node)} onClose={handleClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit}>
        <DialogTitle>Edit chapter</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField
            required
            autoFocus
            id="edit-chapter-title"
            label="Chapter title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={isSubmitting}
          />
          {error && <p role="alert">{error}</p>}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={isSubmitting}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save changes'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default EditNodeDialog
