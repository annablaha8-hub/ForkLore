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
import ChangeUsernameDialog from '../ChangeUsernameDialog/ChangeUsernameDialog'
import './Settings.css'

/**
 * Settings page for account and appearance preferences.
 */
function Settings() {
  const { user } = useAuth()
  const [isUsernameDialogOpen, setIsUsernameDialogOpen] = useState(false)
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
            <Typography variant="h6" component="h3" gutterBottom>
              Change username
            </Typography>
            <Box className="settings-username-action">
              <Typography color="text.secondary">
                Current username: {user.username}
              </Typography>
              <Button
                className="settings-change-username"
                variant="contained"
                onClick={() => setIsUsernameDialogOpen(true)}
              >
                Change username
              </Button>
            </Box>
            {success && <Alert severity="success" role="status">{success}</Alert>}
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
    </Container>
  )
}

export default Settings
