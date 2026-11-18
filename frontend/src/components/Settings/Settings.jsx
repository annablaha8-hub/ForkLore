import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Typography,
} from '@mui/material'
import { Navigate } from 'react-router'
import { useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import AppHeader from '../AppHeader/AppHeader'
import '../Home/Home.css'
import ChangePasswordDialog from '../ChangePasswordDialog/ChangePasswordDialog'
import ChangeUsernameDialog from '../ChangeUsernameDialog/ChangeUsernameDialog'
import './Settings.css'

/**
 * Settings page for account and appearance preferences.
 */
function Settings() {
  const { user } = useAuth()
  const [isUsernameDialogOpen, setIsUsernameDialogOpen] = useState(false)
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false)
  const [success, setSuccess] = useState('')

  if (!user) {
    return <Navigate to="/" replace />
  }

  return (
    <Container maxWidth={false} className="home">
      <AppHeader
        title="Settings"
        subtitle="Manage your account and application preferences."
      />

      <Box className="settings-sections">
        <Card variant="outlined">
          <CardContent>
            <Typography variant="h5" component="h2" gutterBottom>
              Account
            </Typography>
            <Typography color="text.secondary" className="settings-current-username">
              Current Username: {user.username}
            </Typography>
            <Box className="settings-account-action">
              <Typography variant="subtitle1" component="h3">
                Change Username:
              </Typography>
              <Button
                className="settings-action-button"
                variant="contained"
                onClick={() => setIsUsernameDialogOpen(true)}
              >
                Change username
              </Button>
              {success && <Alert severity="success" role="status">{success}</Alert>}
            </Box>
            <Box className="settings-account-action">
              <Typography variant="subtitle1" component="h3">
                Change Password:
              </Typography>
              <Button
                className="settings-action-button"
                variant="contained"
                onClick={() => setIsPasswordDialogOpen(true)}
              >
                Change password
              </Button>
            </Box>
          </CardContent>
        </Card>
        <Card variant="outlined">
          <CardContent>
            <Typography variant="h5" component="h2" gutterBottom>
              Appearance
            </Typography>
            <Typography color="text.secondary">
              Choose between light and dark mode.
            </Typography>
          </CardContent>
        </Card>
      </Box>
      <ChangeUsernameDialog
        open={isUsernameDialogOpen}
        onClose={() => setIsUsernameDialogOpen(false)}
        onUpdated={() => setSuccess('Your username has been updated.')}
      />
      <ChangePasswordDialog
        open={isPasswordDialogOpen}
        onClose={() => setIsPasswordDialogOpen(false)}
      />
    </Container>
  )
}

export default Settings
