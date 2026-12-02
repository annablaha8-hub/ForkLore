import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import {
  Alert, Avatar, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogContentText, DialogTitle, IconButton, MenuItem, TextField, Tooltip, Typography,
} from '@mui/material'
import { useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import './CollaboratorsDialog.css'

const ROLE_LABELS = { OWNER: 'Owner', EDITOR: 'Editor', COMMENTER: 'Commenter', VIEWER: 'Viewer' }
const ASSIGNABLE_ROLES = ['EDITOR', 'COMMENTER', 'VIEWER']

/**
 * Lists a story's collaborators. The owner can add people, change roles, remove people and
 * transfer ownership. Everyone else sees the list, and can leave the story if they are
 * a collaborator.
 *
 * @param open whether the dialog is visible
 * @param access the object returned by useCollaborators(), owned by the page
 * @param onClose called when the dialog is dismissed
 * @param onLeft called after the current user removed themselves from the story
 */
function CollaboratorsDialog({ open, access, onClose, onLeft }) {
  const { user } = useAuth()
  const { collaborators, currentRole, isLoading, error: loadError, add, changeRole, remove } = access
  const [username, setUsername] = useState('')
  const [newRole, setNewRole] = useState('EDITOR')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [transferTo, setTransferTo] = useState(null) // The collaborator awaiting confirmation.
  const isOwner = currentRole === 'OWNER'

  // Runs one change, keeping the dialog from being used twice at once.
  const perform = async (action, fallback) => {
    setError('')
    setBusy(true)
    try {
      await action()
      return true
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : fallback)
      return false
    } finally {
      setBusy(false)
    }
  }

  const handleClose = () => {
    if (!busy) {
      setError('')
      setUsername('')
      onClose()
    }
  }

  const handleAdd = async (event) => {
    event.preventDefault()
    if (await perform(() => add({ username: username.trim(), role: newRole }), 'Unable to add the collaborator.')) {
      setUsername('')
    }
  }

  const handleRoleChange = (collaborator, role) => {
    if (role === 'OWNER') {
      setTransferTo(collaborator) // Handing the story over is confirmed first.
      return
    }
    perform(() => changeRole(collaborator.userId, role), 'Unable to change the role.')
  }

  const confirmTransfer = async () => {
    const target = transferTo
    setTransferTo(null)
    await perform(() => changeRole(target.userId, 'OWNER'), 'Unable to transfer the story.')
  }

  const handleRemove = async (collaborator) => {
    const leaving = collaborator.userId === user.id
    const removed = await perform(() => remove(collaborator.userId), 'Unable to remove the collaborator.')
    if (removed && leaving) {
      onLeft?.()
    }
  }

  return (
    <>
      <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
        <DialogTitle>Collaborators</DialogTitle>
        <DialogContent className="collaborators-content">
          {isLoading && (
            <Box className="collaborators-loading">
              <CircularProgress size={16} aria-hidden="true" />
              <Typography variant="body2" color="text.secondary">Loading collaborators...</Typography>
            </Box>
          )}
          {loadError && <Alert severity="error">{loadError}</Alert>}

          <ul className="collaborators-list" aria-label="Collaborators">
            {collaborators.map((collaborator) => {
              const isSelf = collaborator.userId === user?.id
              const isRowOwner = collaborator.role === 'OWNER'
              return (
                <li key={collaborator.userId} className="collaborators-row">
                  <Avatar className="collaborators-avatar" aria-hidden="true">
                    {collaborator.username.charAt(0).toUpperCase()}
                  </Avatar>
                  <Typography variant="body2" className="collaborators-name">
                    {collaborator.username}{isSelf && ' (you)'}
                  </Typography>
                  {isOwner && !isRowOwner ? (
                    <TextField
                      select
                      size="small"
                      className="collaborators-role"
                      value={collaborator.role}
                      disabled={busy}
                      onChange={(event) => handleRoleChange(collaborator, event.target.value)}
                      slotProps={{ select: { SelectDisplayProps: { 'aria-label': `Role of ${collaborator.username}` } } }}
                    >
                      {ASSIGNABLE_ROLES.map((role) => (
                        <MenuItem key={role} value={role}>{ROLE_LABELS[role]}</MenuItem>
                      ))}
                      <MenuItem value="OWNER">Owner (transfer story)</MenuItem>
                    </TextField>
                  ) : (
                    <Chip label={ROLE_LABELS[collaborator.role]} color={isRowOwner ? 'primary' : 'default'} />
                  )}
                  {isOwner && !isRowOwner && (
                    <Tooltip title="Remove from story">
                      <IconButton
                        size="small"
                        aria-label={`Remove ${collaborator.username}`}
                        disabled={busy}
                        onClick={() => handleRemove(collaborator)}
                      >
                        <DeleteOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                  {!isOwner && isSelf && (
                    <Button size="small" variant="outlined" color="error" disabled={busy} onClick={() => handleRemove(collaborator)}>
                      Leave story
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>

          {isOwner && (
            <Box component="form" className="collaborators-add" onSubmit={handleAdd}>
              <TextField
                required
                id="collaborator-username"
                label="Username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                disabled={busy}
              />
              <TextField
                select
                className="collaborators-add-role"
                id="collaborator-role"
                label="Role"
                value={newRole}
                onChange={(event) => setNewRole(event.target.value)}
                disabled={busy}
              >
                {ASSIGNABLE_ROLES.map((role) => (
                  <MenuItem key={role} value={role}>{ROLE_LABELS[role]}</MenuItem>
                ))}
              </TextField>
              <Button type="submit" variant="contained" disabled={busy || username.trim() === ''}>
                Add
              </Button>
            </Box>
          )}
          {!isOwner && !isLoading && currentRole && (
            <Typography variant="body2" color="text.secondary">
              Only the owner can add people or change roles.
            </Typography>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} disabled={busy}>Close</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={transferTo != null} onClose={() => setTransferTo(null)} maxWidth="xs">
        <DialogTitle>Transfer story?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {transferTo?.username} will become the owner. You will become an editor and will not
            be able to manage collaborators any more.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTransferTo(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={confirmTransfer}>Transfer story</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}

export default CollaboratorsDialog