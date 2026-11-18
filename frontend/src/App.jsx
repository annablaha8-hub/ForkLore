import { CssBaseline, ThemeProvider } from '@mui/material'
import {BrowserRouter, Route, Routes} from 'react-router'
import './App.css'
import { AuthProvider } from './auth/AuthContext'
import { PreferencesProvider } from './preferences/PreferencesContext'
import Home from './components/Home/Home'
import Login from './components/Login/Login'
import MyStories from './components/MyStories/MyStories'
import SignUp from './components/SignUp/SignUp'
import Settings from './components/Settings/Settings'
import StoryGraphPage from './components/StoryGraph/StoryGraphPage'
import theme from './theme'

// This is the main app function that sets up the routing and authentication context.
function App() {

  return (
    <ThemeProvider theme={theme} defaultMode="system">
      <CssBaseline />
      <PreferencesProvider>
        <AuthProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/my-stories" element={<MyStories />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<SignUp />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/stories/:storyId" element={<StoryGraphPage />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </PreferencesProvider>
    </ThemeProvider>
  )
}

export default App
