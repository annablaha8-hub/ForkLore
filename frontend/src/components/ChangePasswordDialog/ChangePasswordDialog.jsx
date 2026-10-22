import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import { useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import { changePassword } from '../../services/api'
import './ChangePasswordDialog.css'

// Longest password BCrypt can use, matching the server's limit
const MAX_PASSWORD_LENGTH = 72

/**
 * Dialog with a form for the logged-in user to change their password. Asks for the current
 * password, the new one, and the new one again. Calls onClose when dismissed.
 */
function ChangePasswordDialog({ open, onClose }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isChanged, setIsChanged] = useState(false)
  const [error, setError] = useState('')
  const { user } = useAuth()

  // Clears the form so the next time the dialog opens it starts empty
  const resetForm = () => {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setIsChanged(false)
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

  // This is called when the form is submitted. It checks the new password on the client first,
  // then sends the change, and shows a confirmation or the error from the server
  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.')
      return
    }
    if (newPassword === currentPassword) {
      setError('The new password must be different from the current one.')
      return
    }

    setIsSubmitting(true)
    try {
      await changePassword(user.id, { currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setIsChanged(true)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to change the password. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="xs">
      <form onSubmit={handleSubmit}>
        <DialogTitle>Change Password</DialogTitle>
        <DialogContent className="change-password-fields">
          {isChanged ? (
            <p role="status">Your password has been changed.</p>
          ) : (
            <>
              <TextField
                required
                autoFocus
                id="current-password"
                label="Current password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                disabled={isSubmitting}
              />
              <TextField
                required
                id="new-password"
                label="New password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                disabled={isSubmitting}
                slotProps={{ htmlInput: { maxLength: MAX_PASSWORD_LENGTH } }}
              />
              <TextField
                required
                id="confirm-password"
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                disabled={isSubmitting}
                slotProps={{ htmlInput: { maxLength: MAX_PASSWORD_LENGTH } }}
              />
              {error && <p role="alert">{error}</p>}
            </>
          )}
        </DialogContent>
        <DialogActions>
          {isChanged ? (
            <Button onClick={handleClose}>Close</Button>
          ) : (
            <>
              <Button onClick={handleClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" variant="contained" disabled={isSubmitting}>
                {isSubmitting ? 'Changing...' : 'Change password'}
              </Button>
            </>
          )}
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default ChangePasswordDialog