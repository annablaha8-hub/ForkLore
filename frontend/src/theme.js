import { createTheme } from '@mui/material/styles'

// MUI theme with both a light and a dark palette. MUI picks the one that matches the operating
// system setting, the same way index.css switches the page background, so text and inputs stay
// readable in either mode.
const theme = createTheme({
  colorSchemes: { light: true, dark: true },
})

export default theme
