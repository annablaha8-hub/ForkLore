import {
  Alert,
  Box,
  Button,
  Card,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  Switch,
  Typography,
} from '@mui/material'
import { useColorScheme } from '@mui/material/styles'
import { Navigate } from 'react-router'
import { useState } from 'react'

import { useAuth } from '../../auth/useAuth'
import { usePreferences } from '../../preferences/usePreferences'
import ChangePasswordDialog from '../ChangePasswordDialog/ChangePasswordDialog'
import ChangeUsernameDialog from '../ChangeUsernameDialog/ChangeUsernameDialog'
import PageLayout from '../PageLayout/PageLayout'
import HelpButton from '../HelpButton/HelpButton'
import HelpContent from '../HelpDialog/HelpContent.jsx'
import HelpDialog from '../HelpDialog/HelpDialog'
import { HELP_CONTENT } from '../HelpDialog/helpContent'
import SettingsRow from './SettingsRow'
import './Settings.css'

/**
 * Settings page for account and appearance preferences.
 */
function Settings() {
  const { user } = useAuth()
  const {
    preferences,
    updatePreference,
    storageError,
    systemReducedMotion,
  } = usePreferences()
  const { mode, setMode, systemMode } = useColorScheme()
  const [isUsernameDialogOpen, setIsUsernameDialogOpen] = useState(false)
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false)
  const [success, setSuccess] = useState('')
  const [appearanceError, setAppearanceError] = useState('')
  const [isHelpOpen, setIsHelpOpen] = useState(false)

  if (!user) {
    return <Navigate to="/" replace />
  }

  const selectedMode = mode === 'system'
    ? systemMode ?? 'light'
    : mode ?? 'light'

  const handleColorModeChange = (event) => {
    const nextMode = event.target.value
    try {
      window.localStorage.setItem(`forklore.mode.${user.id}`, nextMode)
      setMode(nextMode)
      setAppearanceError('')
    } catch {
      setAppearanceError('Unable to save your color mode preference. Please try again.')
    }
  }

  return (
    <PageLayout
      layout="narrow"
      title="Settings"
      subtitle="Manage your account and application preferences."
      actions={<HelpButton onClick={() => setIsHelpOpen(true)} />}
    >
      {storageError && <Alert severity="error" className="settings-alert">{storageError}</Alert>}
      <Box className="settings-sections">
        <Card component="section" aria-labelledby="settings-account" className="settings-section">
          <Typography id="settings-account" variant="subtitle1" component="h2" className="settings-section-title">
            Account
          </Typography>
          <SettingsRow label="Username" description={user.username}>
            <Button
              className="settings-action-button"
              variant="outlined"
              size="small"
              onClick={() => setIsUsernameDialogOpen(true)}
            >
              Change username
            </Button>
          </SettingsRow>
          <SettingsRow label="Password" description="Change the password you use to log in.">
            <Button
              className="settings-action-button"
              variant="outlined"
              size="small"
              onClick={() => setIsPasswordDialogOpen(true)}
            >
              Change password
            </Button>
          </SettingsRow>
          {success && <Alert severity="success" role="status" className="settings-alert">{success}</Alert>}
        </Card>

        <Card component="section" aria-labelledby="settings-appearance" className="settings-section">
          <Typography id="settings-appearance" variant="subtitle1" component="h2" className="settings-section-title">
            Appearance
          </Typography>
          <SettingsRow label="Color mode" labelId="settings-color-mode-label">
            <RadioGroup
              row
              aria-labelledby="settings-color-mode-label"
              name="settings-color-mode"
              value={selectedMode}
              onChange={handleColorModeChange}
            >
              <FormControlLabel value="light" control={<Radio />} label="Light mode" />
              <FormControlLabel value="dark" control={<Radio />} label="Dark mode" />
            </RadioGroup>
          </SettingsRow>
          {appearanceError && <Alert severity="error" role="alert" className="settings-alert">{appearanceError}</Alert>}
        </Card>

        <Card component="section" aria-labelledby="settings-writing" className="settings-section">
          <Typography id="settings-writing" variant="subtitle1" component="h2" className="settings-section-title">
            Writing
          </Typography>
          <SettingsRow
            label="Editor text size"
            labelId="settings-editor-font-size-label"
            description="How big chapter text is while you write."
          >
            <Select
              size="small"
              className="settings-select"
              labelId="settings-editor-font-size-label"
              value={preferences.editorFontSize}
              onChange={(event) => updatePreference('editorFontSize', event.target.value)}
            >
              <MenuItem value="small">Small</MenuItem>
              <MenuItem value="medium">Medium</MenuItem>
              <MenuItem value="large">Large</MenuItem>
            </Select>
          </SettingsRow>
          <SettingsRow
            label="Editor text width"
            labelId="settings-editor-width-label"
            description="How wide the writing column is."
          >
            <Select
              size="small"
              className="settings-select"
              labelId="settings-editor-width-label"
              value={preferences.editorWidth}
              onChange={(event) => updatePreference('editorWidth', event.target.value)}
            >
              <MenuItem value="narrow">Narrow</MenuItem>
              <MenuItem value="medium">Medium</MenuItem>
              <MenuItem value="wide">Wide</MenuItem>
            </Select>
          </SettingsRow>
        </Card>

        <Card component="section" aria-labelledby="settings-accessibility" className="settings-section">
          <Typography id="settings-accessibility" variant="subtitle1" component="h2" className="settings-section-title">
            Accessibility
          </Typography>
          <SettingsRow
            label="Larger interface text"
            labelId="settings-larger-text-label"
            description="Makes all text in the app a little bigger."
          >
            <Switch
              checked={preferences.largerInterfaceText}
              onChange={(event) => updatePreference('largerInterfaceText', event.target.checked)}
              slotProps={{ input: { 'aria-labelledby': 'settings-larger-text-label' } }}
            />
          </SettingsRow>
          <SettingsRow
            label="Reduce motion"
            labelId="settings-reduce-motion-label"
            description="Turns off animations. Follows your system setting until you change it."
          >
            <Switch
              checked={preferences.reduceMotion ?? systemReducedMotion}
              onChange={(event) => updatePreference('reduceMotion', event.target.checked)}
              slotProps={{ input: { 'aria-labelledby': 'settings-reduce-motion-label' } }}
            />
          </SettingsRow>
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
      <HelpDialog
        open={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        title="Settings"
      >
        <HelpContent content={HELP_CONTENT.settings} />
      </HelpDialog>
    </PageLayout>
  )
}

export default Settings
