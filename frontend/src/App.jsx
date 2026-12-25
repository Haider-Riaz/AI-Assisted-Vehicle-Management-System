import { Navigate, Route, Routes } from 'react-router-dom'
import CarButton from './components/CarButton.jsx'
import Guard from './components/Guard.jsx'
import AuthLayout from './pages/AuthLayout.jsx'
import ForgotPage from './pages/ForgotPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import ProfilePage from './pages/ProfilePage.jsx'
import ResetPage from './pages/ResetPage.jsx'
import SignupPage from './pages/SignupPage.jsx'
import DealerDashboard from './pages/DealerDashboard.jsx'
import PersonalDashboard from './pages/PersonalDashboard.jsx'
import VerifyPage from './pages/VerifyPage.jsx'
import BillsPage from './pages/dealer/BillsPage.jsx'
import CustomersPage from './pages/dealer/CustomersPage.jsx'
import ImportCostsPage from './pages/dealer/ImportCostsPage.jsx'
import InventoryPage from './pages/dealer/InventoryPage.jsx'
import ReportsPage from './pages/dealer/ReportsPage.jsx'
import SalesPage from './pages/dealer/SalesPage.jsx'
import DocumentsPage from './pages/personal/DocumentsPage.jsx'
import ExpensesPage from './pages/personal/ExpensesPage.jsx'
import RemindersPage from './pages/personal/RemindersPage.jsx'
import VehiclesPage from './pages/personal/VehiclesPage.jsx'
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
          <Route path="/email" element={<VerifyPage kind="email" />} />
          <Route path="/forgot" element={<ForgotPage />} />
          <Route path="/reset" element={<ResetPage />} />
        </Route>
        <Route element={<Guard role="personal" />}>
          <Route path="/personal" element={<PersonalDashboard />} />
          <Route path="/personal/vehicles" element={<VehiclesPage />} />
          <Route path="/personal/expenses" element={<ExpensesPage />} />
          <Route path="/personal/reminders" element={<RemindersPage />} />
          <Route path="/personal/documents" element={<DocumentsPage />} />
          <Route path="/personal/profile" element={<ProfilePage role="personal" />} />
        </Route>
        <Route element={<Guard role="dealer" />}>
          <Route path="/dealer" element={<DealerDashboard />} />
          <Route path="/dealer/inventory" element={<InventoryPage />} />
          <Route path="/dealer/import-costs" element={<ImportCostsPage />} />
          <Route path="/dealer/sales" element={<SalesPage />} />
          <Route path="/dealer/customers" element={<CustomersPage />} />
          <Route path="/dealer/expenses" element={<BillsPage />} />
          <Route path="/dealer/reports" element={<ReportsPage />} />
          <Route path="/dealer/profile" element={<ProfilePage role="dealer" />} />
        </Route>
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      <CarButton />
    </SessionProvider>
  )
}
