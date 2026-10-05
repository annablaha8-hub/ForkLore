import {BrowserRouter, Route, Routes} from 'react-router'
import './App.css'
import Login from './components/Login'
import NavigationHeader from './components/NavigationHeader'

function App() {

  return (
    <BrowserRouter>
      <NavigationHeader />
      <Routes>
        <Route path="/" element={<div>Home</div>} />
        <Route path="/login" element={<Login />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
