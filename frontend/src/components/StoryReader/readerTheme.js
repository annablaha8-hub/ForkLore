import { createTheme } from '@mui/material/styles'

import { components, typography } from '../../theme'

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
 * Builds the reader's theme. The reader uses its own colors, so a temporary switch here does not
 * restyle the rest of the app. The mode itself starts from the settings page and can be overridden
 * for the current visit only. Sizes and component defaults match the app; only the colors and the
 * serif reading font differ.
 *
 * @param mode 'light' or 'dark'
 */
export function createReaderTheme(mode) {
  return createTheme({
    palette: palettes[mode],
    shape: { borderRadius: 8 },
    typography: {
      ...typography,
      fontFamily: 'Georgia, "Times New Roman", serif',
    },
    components,
  })
}
