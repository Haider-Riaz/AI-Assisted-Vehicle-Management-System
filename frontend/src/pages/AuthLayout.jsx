import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useSession } from '../store/Session.jsx'

const link_pages = ['/verify', '/reset']

export default function AuthLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user, set_user } = useSession()

  function enter_app(next_user) {
    set_user(next_user)
    navigate(`/${next_user.role}`, { replace: true })
  }

  if (user && !link_pages.includes(pathname)) return <Navigate to={`/${user.role}`} replace />

  return (
    <div className="mx-auto grid min-h-svh max-w-[1500px] content-center gap-12 px-6 py-12 sm:px-12 lg:grid-cols-2 lg:items-center">
      <div>
        <h1 className="display text-4xl lg:text-6xl">apexfleet.ai</h1>
        <p className="text-muted mt-4 max-w-[42ch] leading-relaxed">
          Fuel, service and repair costs for your own cars. Stock, import costs and sales for your
          showroom.
        </p>
      </div>
      <main className="mx-auto w-full max-w-sm">
        <Outlet context={{ enter_app, leaving: false }} />
      </main>
    </div>
  )
}
