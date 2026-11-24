import { createTheme } from '@mui/material/styles'

// Both color schemes support the OS default and explicit user-selected modes.
const theme = createTheme({
  cssVariables: true,
  colorSchemes: { light: true, dark: true },
  colorSchemeSelector: 'data',
})

export default theme
