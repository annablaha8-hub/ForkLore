import { createTheme } from '@mui/material/styles'

// Light reading theme from the story viewer mockup: a grey backdrop, a pale page, serif text and
// purple choice buttons. The reader uses its own theme so it does not follow the system dark mode.
const readerLightTheme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#483D66' },
    background: { default: '#F2F2F2', paper: '#FFFFFF' },
    text: { primary: '#1c1b1f' },
  },
  typography: {
    fontFamily: 'Georgia, "Times New Roman", serif',
  },
})

export default readerLightTheme
