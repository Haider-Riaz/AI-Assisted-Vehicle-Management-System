import { Navigate, Route, Routes } from 'react-router-dom'
import CarButton from './components/CarButton.jsx'
import Guard from './components/Guard.jsx'
import AuthLayout from './pages/AuthLayout.jsx'
import ForgotPage from './pages/ForgotPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import ResetPage from './pages/ResetPage.jsx'
import SignupPage from './pages/SignupPage.jsx'
import StartPage from './pages/StartPage.jsx'
import VerifyPage from './pages/VerifyPage.jsx'
import SessionProvider from './store/Session.jsx'

// routes
export default function App() {
  return (
    <SessionProvider>
      <Routes>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/verify" element={<VerifyPage />} />
          <Route path="/forgot" element={<ForgotPage />} />
          <Route path="/reset" element={<ResetPage />} />
        </Route>
        <Route element={<Guard role="personal" />}>
          <Route path="/personal" element={<StartPage role="personal" />} />
        </Route>
        <Route element={<Guard role="dealer" />}>
          <Route path="/dealer" element={<StartPage role="dealer" />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      <CarButton />
    </SessionProvider>
  )
}
