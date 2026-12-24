import { Route, Routes } from 'react-router-dom'
import StartPage from './pages/StartPage.jsx'

// routes
export default function App() {
  return (
    <Routes>
      <Route path="*" element={<StartPage />} />
    </Routes>
  )
}
