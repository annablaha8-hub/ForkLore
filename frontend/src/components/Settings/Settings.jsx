import { Box, Card, CardContent, Container, Typography } from '@mui/material'
import { Navigate } from 'react-router'

import { useAuth } from '../../auth/useAuth'
import AppHeader from '../AppHeader/AppHeader'
import '../Home/Home.css'
import './Settings.css'

/**
 * Settings page scaffold for account and appearance preferences.
 */
function Settings() {
  const { user } = useAuth()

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
            <Typography color="text.secondary">
              Update your username and password.
            </Typography>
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
    </Container>
  )
}

export default Settings
