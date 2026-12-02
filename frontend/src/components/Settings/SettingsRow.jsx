import { Box, Typography } from '@mui/material'

import './Settings.css'

/**
 * One line of a settings section: what the setting is on the left, and the control that changes
 * it on the right.
 *
 * @param label the setting's name
 * @param labelId id for the name, so the control can be labelled by it
 * @param description optional line under the name, such as the current value
 * @param children the control
 */
function SettingsRow({ label, labelId, description, children }) {
  return (
    <Box className="settings-row">
      <Box className="settings-row-text">
        <Typography id={labelId} variant="body2" component="h3" className="settings-row-label">
          {label}
        </Typography>
        {description && (
          <Typography variant="body2" className="settings-row-description">
            {description}
          </Typography>
        )}
      </Box>
      <Box className="settings-row-control">{children}</Box>
    </Box>
  )
}

export default SettingsRow
