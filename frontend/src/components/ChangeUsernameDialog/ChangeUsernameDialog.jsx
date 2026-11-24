import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import { useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import { changeUsername } from '../../services/api'
import './ChangeUsernameDialog.css'

// Longest username the server accepts
const MAX_USERNAME_LENGTH = 50

/**
 * Dialog with a form for the logged-in user to change their username. On success the new user
 * is put in the auth context, so the rest of the app shows the new name straight away.
 */
function ChangeUsernameDialog({ open, onClose, onUpdated }) {
  const [username, setUsername] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')
  const { user, setUser } = useAuth()

  // Clears the form so the next time the dialog opens it starts empty
  const resetForm = () => {
    setUsername('')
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

  // Called when the form is submitted. Sends the change, updates the logged-in user and closes
  // the dialog, or shows the error from the server
  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    if (username.trim() === user.username) {
      setError('The new username must be different from the current one.')
      return
    }

    setIsSubmitting(true)
    try {
      const updated = await changeUsername(user.id, { username })
      setUser(updated)
      resetForm()
      onUpdated()
      onClose()
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to change the username. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs">
      <form onSubmit={handleSubmit}>
        <DialogTitle>Change Username</DialogTitle>
        <DialogContent className="change-username-fields">
          <TextField
            required
            autoFocus
            id="new-username"
            label="New username"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            disabled={isSubmitting}
            slotProps={{ htmlInput: { maxLength: MAX_USERNAME_LENGTH } }}
          />
          {error && <Alert severity="error" role="alert">{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={isSubmitting}>
            {isSubmitting ? 'Changing...' : 'Change username'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default ChangeUsernameDialog