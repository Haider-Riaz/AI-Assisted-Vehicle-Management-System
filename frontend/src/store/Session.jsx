import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import Failure from '../components/Failure.jsx'
import { find_today, today } from '../lib/dates.js'
import { load_session, post, renew } from '../lib/api.js'

const SessionContext = createContext(null)

export const useSession = () => useContext(SessionContext)

async function find_user() {
  const { user } = await load_session()
  return user ?? (await renew()).user
}

export default function SessionProvider({ children }) {
  const [user, set_user] = useState(undefined)
  const [failure, set_failure] = useState(null)

  const check = useCallback(async () => {
    try {
      const found = await find_user()
      set_user((current) => (JSON.stringify(current) === JSON.stringify(found) ? current : found))
      set_failure(null)
    } catch (error) {
      set_failure(error.message)
    }
  }, [])

  // on open and on return
  useEffect(() => {
    check()
    const leave = () => set_user(null)
    const back = () => {
      if (document.visibilityState !== 'visible') return
      if (find_today() !== today && !document.querySelector('dialog[open]')) location.reload()
      else check()
    }
    addEventListener('signed-out', leave)
    document.addEventListener('visibilitychange', back)
    return () => {
      removeEventListener('signed-out', leave)
      document.removeEventListener('visibilitychange', back)
    }
  }, [check])

  async function sign_out() {
    await post('auth/logout/')
    set_user(null)
  }

  async function switch_role(role) {
    set_user((await post('auth/switch/', { role })).user)
  }

  if (user === undefined) {
    if (!failure) return null
    return <Failure message={failure} on_retry={check} />
  }

  return (
    <SessionContext value={{ user, set_user, sign_out, switch_role }}>{children}</SessionContext>
  )
}
