import { useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import RaceLine from '../components/RaceLine.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'
import { Wordmark } from '../components/Logo.jsx'
import { is_still } from '../lib/motion.js'
import forge_light from '../assets/apex-forge-light.png'
import forge_dark from '../assets/apex-forge-dark.png'
import { useTheme } from '../lib/theme.js'
import { useSession } from '../store/Session.jsx'

const link_pages = ['/verify', '/email', '/reset']

export default function AuthLayout() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { user, set_user } = useSession()
  const theme = useTheme()
  const [leaving, set_leaving] = useState(false)

  // exit
  function enter_app(next_user) {
    const path = `/${next_user.role}`
    set_user(next_user)
    if (is_still()) return navigate(path, { replace: true })
    set_leaving(true)
    setTimeout(() => navigate(path, { replace: true }), 1300)
  }

  if (user && !leaving && !link_pages.includes(pathname))
    return <Navigate to={`/${user.role}`} replace />

  return (
    <div className="relative min-h-full overflow-hidden">
      <RaceLine leaving={leaving} />

      <div className="relative mx-auto grid min-h-svh max-w-[1500px] grid-rows-[auto_1fr_auto] lg:grid-cols-12 lg:grid-rows-[1fr_auto]">
        {/* mark */}
        <div className="flex flex-col items-center px-6 pt-10 lg:col-span-7 lg:items-start lg:justify-center lg:pt-0 lg:pl-[8vw]">
          <div data-mark className="aspect-[66/52] w-32 sm:w-40 lg:w-[min(27vw,400px)]" />
          <h1 className="mt-5 lg:mt-9 lg:ml-[min(5.6vw,84px)]">
            <Wordmark className="text-4xl lg:text-[clamp(2.75rem,4.6vw,4.5rem)] lg:leading-none" />
          </h1>
          <p className="text-muted mt-4 hidden max-w-[42ch] text-base leading-relaxed lg:ml-[min(5.6vw,84px)] lg:block">
            Fuel, service and repair costs for your own cars. Stock, import costs and sales for your
            showroom.
          </p>
        </div>

        {/* form */}
        <main className="flex items-center px-6 py-10 sm:px-12 lg:col-span-5 lg:pr-[7vw]">
          <div className="mx-auto w-full max-w-sm">
            <Outlet context={{ enter_app, leaving }} />
          </div>
        </main>

        {/* maker */}
        <footer className="flex flex-wrap items-center justify-between gap-4 px-6 pb-6 lg:col-span-12 lg:px-[8vw]">
          <p className="text-muted flex items-center gap-3 text-sm">
            Developed by
            <img
              src={theme === 'dark' ? forge_dark : forge_light}
              alt="Apex Forge"
              className="h-7 w-auto"
            />
          </p>
          <ThemeToggle />
        </footer>
      </div>

      <div
        aria-hidden="true"
        className={`bg-canvas pointer-events-none fixed inset-0 z-50 transition-[clip-path] delay-[450ms] duration-[800ms] ease-[cubic-bezier(0.7,0,0.84,0)] [--apex:47%_14%] lg:[--apex:19%_47%] ${leaving ? '[clip-path:circle(150%_at_var(--apex))]' : '[clip-path:circle(0%_at_var(--apex))]'}`}
      />
    </div>
  )
}
