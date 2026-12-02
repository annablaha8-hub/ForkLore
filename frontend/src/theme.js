import { createTheme } from '@mui/material/styles'

/**
 * The app's design tokens. Colors, type sizes and component defaults all live here; index.css maps
 * the palette to short CSS variables (--accent, --border, ...) so plain CSS follows light and dark
 * mode too. The look is deliberately compact: small inputs, tight dialogs and menus, and
 * sentence-case buttons.
 */

export const FONT_FAMILY = [
  'Inter',
  'system-ui',
  '-apple-system',
  '"Segoe UI"',
  'Roboto',
  '"Helvetica Neue"',
  'Arial',
  'sans-serif',
].join(',')

const RADIUS = 8

// The palette as CSS variables in the app, or as plain colors in a theme without them (the reader)
const paletteOf = (theme) => (theme.vars || theme).palette

const lightPalette = {
  primary: { main: '#5b4bd6', light: '#7d70e0', dark: '#4536b8', contrastText: '#ffffff' },
  secondary: { main: '#0e8a7e', contrastText: '#ffffff' },
  success: { main: '#1f8f55' },
  warning: { main: '#c27c0e' },
  background: { default: '#f6f6f9', paper: '#ffffff' },
  text: { primary: '#18171f', secondary: '#62606f' },
  divider: '#e4e3eb',
}

const darkPalette = {
  primary: { main: '#a99dff', light: '#c5bdff', dark: '#8b7df0', contrastText: '#15121f' },
  secondary: { main: '#4fd1c1', contrastText: '#0b1f1d' },
  success: { main: '#4cc38a' },
  warning: { main: '#e5a83b' },
  background: { default: '#111116', paper: '#1a1a21' },
  text: { primary: '#ececf2', secondary: '#a3a2ae' },
  divider: '#2c2b35',
}

/** Type scale shared by the app and the story reader. */
export const typography = {
  fontFamily: FONT_FAMILY,
  h1: { fontSize: '1.75rem', fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.02em' },
  h2: { fontSize: '1.5rem', fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.015em' },
  h3: { fontSize: '1.375rem', fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.01em' },
  h4: { fontSize: '1.25rem', fontWeight: 650, lineHeight: 1.3, letterSpacing: '-0.01em' },
  h5: { fontSize: '1.125rem', fontWeight: 600, lineHeight: 1.35 },
  h6: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.4 },
  subtitle1: { fontSize: '0.9375rem', fontWeight: 600, lineHeight: 1.45 },
  subtitle2: { fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.45 },
  body1: { fontSize: '0.9375rem', lineHeight: 1.55 },
  body2: { fontSize: '0.875rem', lineHeight: 1.5 },
  caption: { fontSize: '0.75rem', lineHeight: 1.45 },
  overline: { fontSize: '0.6875rem', fontWeight: 600, letterSpacing: '0.08em', lineHeight: 1.6 },
  button: { fontSize: '0.875rem', fontWeight: 600, textTransform: 'none', letterSpacing: 0 },
}

/** Compact defaults for the MUI components the app uses. Also reused by the reader's theme. */
export const components = {
  MuiButton: {
    defaultProps: { disableElevation: true },
    styleOverrides: {
      root: { borderRadius: RADIUS, minWidth: 0 },
      sizeSmall: { padding: '3px 10px', fontSize: '0.8125rem' },
      sizeMedium: { padding: '5px 14px' },
      sizeLarge: { padding: '8px 20px', fontSize: '0.9375rem' },
    },
  },
  MuiToggleButton: {
    styleOverrides: { root: { textTransform: 'none' } },
  },
  MuiTextField: { defaultProps: { size: 'small' } },
  MuiAutocomplete: { defaultProps: { size: 'small' } },
  MuiOutlinedInput: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: RADIUS,
        backgroundColor: paletteOf(theme).background.paper,
      }),
    },
  },
  MuiInputLabel: {
    styleOverrides: { root: { fontSize: '0.875rem' } },
  },
  MuiFormHelperText: {
    styleOverrides: { root: { marginLeft: 2, marginRight: 2 } },
  },
  MuiFormControlLabel: {
    styleOverrides: { label: { fontSize: '0.875rem' } },
  },
  MuiSwitch: { defaultProps: { size: 'small' } },
  MuiRadio: { defaultProps: { size: 'small' } },
  MuiChip: {
    defaultProps: { size: 'small' },
    styleOverrides: {
      root: { borderRadius: 6, fontWeight: 500 },
      sizeSmall: { height: 22, fontSize: '0.75rem' },
      labelSmall: { paddingLeft: 7, paddingRight: 7 },
    },
  },
  MuiPaper: {
    styleOverrides: { root: { backgroundImage: 'none' } },
  },
  MuiCard: {
    defaultProps: { variant: 'outlined' },
    styleOverrides: { root: { borderRadius: 10 } },
  },
  MuiCardContent: {
    styleOverrides: { root: { padding: 14, '&:last-child': { paddingBottom: 14 } } },
  },
  MuiCardActions: {
    styleOverrides: { root: { padding: '6px 8px 8px 14px' } },
  },
  MuiMenu: {
    styleOverrides: {
      paper: ({ theme }) => ({
        marginTop: 4,
        minWidth: 168,
        border: `1px solid ${paletteOf(theme).divider}`,
        boxShadow: '0 8px 24px -6px rgb(16 15 25 / 0.18)',
      }),
      list: { padding: 4 },
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: { minHeight: 32, borderRadius: 6, fontSize: '0.875rem', paddingTop: 4, paddingBottom: 4 },
    },
  },
  MuiListItemIcon: {
    styleOverrides: { root: { minWidth: '28px !important' } },
  },
  MuiDialog: {
    styleOverrides: {
      paper: ({ theme }) => ({ borderRadius: 12, border: `1px solid ${paletteOf(theme).divider}` }),
    },
  },
  MuiDialogTitle: {
    styleOverrides: {
      root: { padding: '16px 20px 6px', fontSize: '1.0625rem', fontWeight: 650, lineHeight: 1.4 },
    },
  },
  MuiDialogContent: {
    styleOverrides: {
      // Room above the first field so a small text field's floating label is not cut off.
      root: { padding: '8px 20px', '.MuiDialogTitle-root + &': { paddingTop: 8 } },
    },
  },
  MuiDialogContentText: {
    styleOverrides: { root: { fontSize: '0.875rem' } },
  },
  MuiDialogActions: {
    styleOverrides: { root: { padding: '12px 20px 16px' } },
  },
  MuiAlert: {
    styleOverrides: {
      root: { borderRadius: RADIUS, padding: '2px 12px', fontSize: '0.8125rem', alignItems: 'center' },
      icon: { padding: '6px 0', marginRight: 8, fontSize: 20 },
      message: { padding: '6px 0' },
      action: { paddingTop: 0 },
    },
  },
  MuiTooltip: {
    styleOverrides: {
      tooltip: { fontSize: '0.75rem', fontWeight: 500, padding: '4px 8px', borderRadius: 6 },
    },
  },
  MuiAvatar: {
    styleOverrides: { root: { fontWeight: 600 } },
  },
  MuiLink: {
    defaultProps: { underline: 'hover' },
  },
}

// Both color schemes support the OS default and explicit user-selected modes.
const theme = createTheme({
  cssVariables: true,
  colorSchemes: {
    light: { palette: lightPalette },
    dark: { palette: darkPalette },
  },
  colorSchemeSelector: 'data',
  shape: { borderRadius: RADIUS },
  typography,
  components,
})

export default theme
