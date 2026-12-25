import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import Failure from '../components/Failure.jsx'
import { api } from '../lib/api.js'
import Toast from './Toast.jsx'

const StoreContext = createContext(null)

export const useStore = () => useContext(StoreContext)

// records of one profile, always as the server has them
export default function StoreProvider({ area, children }) {
  const [data, set_data] = useState(null)
  const [failure, set_failure] = useState(null)
  const [notice, set_notice] = useState(null)
  const close = useCallback(() => set_notice(null), [])

  const load = useCallback(async () => {
    try {
      set_data(await api('GET', `${area}/records/`))
      set_failure(null)
    } catch (error) {
      set_failure(error.message)
    }
  }, [area])

  useEffect(() => {
    load()
  }, [load])

  // change, reload, report
  async function change(method, path, body, message, undo) {
    const result = await api(method, `${area}/${path}`, body)
    await load()
    set_notice({
      message: typeof message === 'function' ? message(result) : message,
      undo: undo && (() => attempt(...undo)),
    })
    return result
  }

  // for buttons without a form
  const attempt = (...details) =>
    change(...details).catch((error) => {
      set_notice({ message: error.message })
      load()
    })

  const say = (message) => set_notice({ message })

  if (failure) return <Failure message={failure} on_retry={load} />
  if (!data)
    return (
      <p role="status" className="settle text-muted p-8 text-sm [animation-delay:400ms]">
        Loading your records
      </p>
    )

  return (
    <StoreContext value={{ data, change, attempt, say }}>
      {children}
      <Toast notice={notice} on_close={close} />
    </StoreContext>
  )
}
