import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Typography,
} from '@mui/material'
import { useColorScheme } from '@mui/material/styles'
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
  const { mode, setMode, systemMode } = useColorScheme()
  const [isUsernameDialogOpen, setIsUsernameDialogOpen] = useState(false)
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false)
  const [success, setSuccess] = useState('')
  const [appearanceError, setAppearanceError] = useState('')

  if (!user) {
    return <Navigate to="/" replace />
  }

  const selectedMode = mode === 'system'
    ? systemMode ?? 'light'
    : mode ?? 'light'

  const handleColorModeChange = (event) => {
    const nextMode = event.target.value
    try {
      window.localStorage.setItem('mode', nextMode)
      setMode(nextMode)
      setAppearanceError('')
    } catch {
      setAppearanceError('Unable to save your color mode preference. Please try again.')
    }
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
            <FormControl>
              <FormLabel id="settings-color-mode-label">Color mode</FormLabel>
              <RadioGroup
                aria-labelledby="settings-color-mode-label"
                name="settings-color-mode"
                value={selectedMode}
                onChange={handleColorModeChange}
              >
                <FormControlLabel value="light" control={<Radio />} label="Light mode" />
                <FormControlLabel value="dark" control={<Radio />} label="Dark mode" />
              </RadioGroup>
            </FormControl>
            {appearanceError && <Alert severity="error" role="alert">{appearanceError}</Alert>}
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
