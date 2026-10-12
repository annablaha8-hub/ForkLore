import { CssBaseline, ThemeProvider } from '@mui/material'
import {BrowserRouter, Route, Routes} from 'react-router'
import './App.css'
import { AuthProvider } from './auth/AuthContext'
import Home from './components/Home/Home'
import Login from './components/Login/Login'
import SignUp from './components/SignUp/SignUp'
import theme from './theme'

// This is the main app function that sets up the routing and authentication context.
function App() {

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<SignUp />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
