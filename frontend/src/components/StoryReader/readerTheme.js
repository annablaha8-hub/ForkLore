import { createTheme } from '@mui/material/styles'

// Colors from the story viewer mockup. Choice buttons use the primary color: dark grey on the
// light page, light grey on the dark one.
const palettes = {
  light: {
    mode: 'light',
    primary: { main: '#333333', contrastText: '#FFFFFF' },
    background: { default: '#F2F2F2', paper: '#FFFFFF' },
    text: { primary: '#1C1B1F', secondary: '#9E9E9E' },
  },
  dark: {
    mode: 'dark',
    primary: { main: '#D9D9D9', contrastText: '#1C1B1F' },
    background: { default: '#2B2B2B', paper: '#333333' },
    text: { primary: '#F2F2F2', secondary: '#A6A6A6' },
  },
}

/**
 * Builds the reader's theme. The reader uses its own theme so its light or dark setting does not
 * follow the rest of the app or the operating system.
 *
 * @param mode 'light' or 'dark'
 */
export function createReaderTheme(mode) {
  return createTheme({
    palette: palettes[mode],
    typography: {
      fontFamily: 'Georgia, "Times New Roman", serif',
    },
  })
}
