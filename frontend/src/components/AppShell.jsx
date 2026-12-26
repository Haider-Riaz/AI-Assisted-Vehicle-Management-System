import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { ArrowLeftRight, LogOut, Menu, MessageSquareText, Search, X } from 'lucide-react'
import AlertBell from './AlertBell.jsx'
import AssistantPanel from './AssistantPanel.jsx'
import Logo from './Logo.jsx'
import ThemeToggle from './ThemeToggle.jsx'
import { profiles } from '../data/users.js'
import { useSession } from '../store/Session.jsx'

function Sidebar({ role, fixed, on_navigate, on_ask }) {
  const navigate = useNavigate()
  const { user, sign_out, switch_role } = useSession()
  const foot_ref = useRef(null)
  const profile = profiles[role]
  const other = role === 'dealer' ? 'personal' : 'dealer'
  const shown_name = role === 'dealer' ? user.showroom : user.name
  const [failure, set_failure] = useState(null)
  const fail = (error) => set_failure(error.message)
  const leave = () => sign_out().catch(fail)
  const change_profile = () =>
    switch_role(other)
      .then(() => navigate(profiles[other].home))
      .catch(fail)

  // keep the car above the line
  useLayoutEffect(() => {
    if (!fixed) return
    const place = () =>
      document.documentElement.style.setProperty(
        '--car-bottom',
        `${foot_ref.current.offsetHeight + 4}px`,
      )
    place()
    const observer = new ResizeObserver(place)
    observer.observe(foot_ref.current)
    return () => observer.disconnect()
  }, [fixed])

  return (
    <div className="border-line bg-canvas flex h-full flex-col border-r">
      <Link to={profile.home} className="flex h-16 shrink-0 items-center px-6">
        <Logo />
      </Link>

      <nav className="mt-4 min-h-0 flex-1 overflow-y-auto">
        {profile.nav.map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end
            onClick={on_navigate}
            className={({ isActive }) =>
              `before:bg-accent before:ease-glide relative flex items-center gap-3 px-6 py-2.5 text-sm transition-colors duration-300 before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:origin-center before:transition-transform before:duration-500 ${isActive ? 'text-ink font-semibold before:scale-y-100' : 'text-muted hover:text-ink before:scale-y-0'}`
            }
          >
            <Icon className="size-4" strokeWidth={1.75} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* parking space of the car */}
      {fixed && <div className="h-18 shrink-0" />}

      <div ref={foot_ref} className="shrink-0">
        <div className="border-line flex items-center justify-between gap-1 border-t py-3 pr-4 pl-3">
          <NavLink
            to={`${profile.home}/profile`}
            onClick={on_navigate}
            title="Open your profile"
            className={({ isActive }) =>
              `hover:bg-sunken min-w-0 flex-1 rounded px-3 py-1.5 transition-colors ${isActive ? 'bg-accent-soft' : ''}`
            }
          >
            <span className="block truncate text-sm font-semibold">{shown_name}</span>
            <span className="text-muted block text-xs">{profile.kind}</span>
          </NavLink>
          <button
            type="button"
            onClick={leave}
            aria-label="Sign out"
            title="Sign out"
            className="text-muted hover:bg-sunken hover:text-ink grid size-9 shrink-0 place-items-center rounded transition-colors"
          >
            <LogOut className="size-4" strokeWidth={1.75} />
          </button>
        </div>
        {failure && (
          <p role="alert" className="text-loss px-6 pb-3 text-xs">
            {failure}
          </p>
        )}
        {user.roles.includes(other) && (
          <button
            type="button"
            onClick={change_profile}
            className="text-accent-ink hover:bg-sunken mx-3 mb-3 flex items-center gap-2 rounded px-3 py-1.5 text-xs font-semibold transition-colors"
          >
            <ArrowLeftRight className="size-3.5" strokeWidth={1.75} />
            Switch to {profiles[other].kind.toLowerCase()}
          </button>
        )}

        <div className="border-accent bg-accent-soft mx-3 mb-3 rounded border-l-2 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <MessageSquareText className="text-accent-ink size-4" strokeWidth={1.75} /> AI assistant
          </p>
          <p className="text-muted mt-1 text-xs leading-relaxed">
            It answers from your own records.
          </p>
          <button
            type="button"
            onClick={on_ask}
            className="bg-button text-button-ink hover:bg-button-hover mt-3 w-full rounded py-2 text-xs font-semibold transition-colors duration-300"
          >
            Open assistant
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AppShell({ role, search, on_search, search_label, children }) {
  const profile = profiles[role]
  const [menu_open, set_menu_open] = useState(false)
  const [assistant_open, set_assistant_open] = useState(false)

  useEffect(() => {
    if (!menu_open) return
    const close = (event) => event.key === 'Escape' && set_menu_open(false)
    addEventListener('keydown', close)
    return () => removeEventListener('keydown', close)
  }, [menu_open])

  return (
    <div className="min-h-full lg:pl-60 print:pl-0">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 lg:block">
        <Sidebar fixed role={role} on_ask={() => set_assistant_open(true)} />
      </aside>

      {/* mobile menu */}
      {menu_open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            aria-label="Close menu"
            onClick={() => set_menu_open(false)}
            className="absolute inset-0 bg-[#0a121b]/60"
          />
          <div className="settle relative h-full w-64">
            <Sidebar
              role={role}
              on_navigate={() => set_menu_open(false)}
              on_ask={() => {
                set_menu_open(false)
                set_assistant_open(true)
              }}
            />
          </div>
        </div>
      )}

      {/* top bar */}
      <header className="print-hide border-line bg-canvas sticky top-0 z-10 flex h-16 items-center gap-3 border-b px-4 sm:px-8">
        <button
          onClick={() => set_menu_open(true)}
          aria-label="Open menu"
          className="border-line grid size-9 shrink-0 place-items-center rounded border lg:hidden"
        >
          {menu_open ? <X className="size-4" /> : <Menu className="size-4" />}
        </button>
        {on_search && (
          <label className="text-muted flex min-w-0 flex-1 items-center gap-2.5 sm:max-w-xs">
            <Search className="size-4 shrink-0" strokeWidth={1.75} />
            <input
              type="search"
              aria-label={search_label ?? profile.search}
              placeholder={search_label ?? profile.search}
              value={search}
              maxLength={80}
              onChange={(event) => on_search(event.target.value)}
              className="text-ink placeholder:text-muted focus:border-accent w-full min-w-0 border-b border-transparent bg-transparent py-1.5 text-sm transition-colors duration-300 outline-none"
            />
          </label>
        )}
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => set_assistant_open(true)}
            className="border-line hover:border-accent hover:bg-accent-soft flex h-9 items-center gap-2 rounded border px-3 text-sm font-medium transition-colors duration-300 lg:hidden"
          >
            <MessageSquareText className="text-accent-ink size-4" strokeWidth={1.75} /> Ask
          </button>
          {role === 'personal' && <AlertBell />}
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-[1320px] px-4 pt-8 pb-28 sm:px-8 lg:py-10">{children}</main>

      <AssistantPanel
        open={assistant_open}
        on_close={() => set_assistant_open(false)}
        role={role}
      />
    </div>
  )
}
