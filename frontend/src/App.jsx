import {BrowserRouter, Route, Routes} from 'react-router'
import './App.css'
import { AuthProvider } from './auth/AuthContext'
import Discovery from './components/Discovery/Discovery'
import UserSettingsProviders from './preferences/UserSettingsProviders'
import Home from './components/Home/Home'
import Login from './components/Login/Login'
import MyStories from './components/MyStories/MyStories'
import SignUp from './components/SignUp/SignUp'
import Settings from './components/Settings/Settings'
import StoryGraphPage from './components/StoryGraph/StoryGraphPage'
import StoryReaderPage from './components/StoryReader/StoryReaderPage'

// This is the main app function that sets up the routing and authentication context.
function App() {

  return (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '') || '/'}>
        <UserSettingsProviders>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/my-stories" element={<MyStories />} />
            <Route path="/discover" element={<Discovery />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<SignUp />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/stories/:storyId" element={<StoryGraphPage />} />
            <Route path="/stories/:storyId/read" element={<StoryReaderPage />} />
          </Routes>
        </UserSettingsProviders>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
