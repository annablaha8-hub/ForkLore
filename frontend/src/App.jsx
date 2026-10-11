import {BrowserRouter, Route, Routes} from 'react-router'
import './App.css'
import { AuthProvider } from './auth/AuthContext'
import { useAuth } from './auth/useAuth'
import Login from './components/Login/Login'
import MenuAppBar from './components/MenuAppBar/MenuAppBar'

// This is a placeholder home function to show the welcome message for the logged-in user. We will 
// want to replace this with a proper home page later. 
function Home() {
  const { user } = useAuth()

  return <div>{user ? `Welcome ${user.username}` : 'Home'}</div>
}

// This is the main app function that sets up the routing and authentication context.
function App() {

  return (
    <AuthProvider>
      <BrowserRouter>
        <MenuAppBar />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
