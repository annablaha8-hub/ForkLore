import { CssBaseline, ThemeProvider } from '@mui/material'

import { useAuth } from '../auth/useAuth'
import theme from '../theme'
import { PreferencesProvider } from './PreferencesContext'

/**
 * Recreates theme and preference state when the signed-in user changes.
 */
function UserSettingsProviders({ children }) {
  const { user } = useAuth()
  const userKey = user?.id ?? 'anonymous'
  const modeStorageKey = `forklore.mode.${userKey}`

  return (
    <ThemeProvider
      key={userKey}
      theme={theme}
      defaultMode="system"
      modeStorageKey={modeStorageKey}
    >
      <CssBaseline />
      <PreferencesProvider key={userKey} userId={userKey}>
        {children}
      </PreferencesProvider>
    </ThemeProvider>
  )
}

export default UserSettingsProviders
