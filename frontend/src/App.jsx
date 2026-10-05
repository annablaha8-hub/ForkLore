import {BrowserRouter, Route, Routes} from 'react-router'
import './App.css'
import Login from './components/Login/Login'
import MenuAppBar from './components/MenuAppBar/MenuAppBar'

function App() {

  return (
    <BrowserRouter>
      <MenuAppBar />
      <Routes>
        <Route path="/" element={<div>Home</div>} />
        <Route path="/login" element={<Login />} />
        <Route path="/login" element={<Login />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
