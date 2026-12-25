import { Navigate, Outlet } from 'react-router-dom'
import StoreProvider from '../store/Store.jsx'
import { useSession } from '../store/Session.jsx'

export default function Guard({ role }) {
  const { user } = useSession()
  if (!user) return <Navigate to="/login" replace />
  if (!user.roles.includes(role)) return <Navigate to={`/${user.role}`} replace />
  if (role === 'dealer') return <Outlet />
  return (
    <StoreProvider key={`${user.id}${role}`} area={role}>
      <Outlet />
    </StoreProvider>
  )
}
