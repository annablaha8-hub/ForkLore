import { Avatar, Box, Chip } from '@mui/material'

/**
 * Chips for the other people editing the chapter right now. Renders nothing when nobody else is.
 *
 * @param collaborators a list of { clientId, name, color }
 */
function EditingCollaborators({ collaborators }) {
  if (collaborators.length === 0) {
    return null
  }

  return (
    <Box className="editing-collaborators" role="group" aria-label="Also editing this chapter">
      {collaborators.map(({ clientId, name, color }) => (
        <Chip
          key={clientId}
          size="small"
          variant="outlined"
          label={name}
          avatar={(
            <Avatar sx={{ bgcolor: `${color} !important`, color: '#fff !important' }}>
              {name.charAt(0).toUpperCase()}
            </Avatar>
          )}
        />
      ))}
    </Box>
  )
}

export default EditingCollaborators