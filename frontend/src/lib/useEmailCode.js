import { useEffect, useState } from 'react'

// secret from an emailed link
export function useEmailCode() {
  const [code] = useState(() => location.hash.slice(1))
  useEffect(() => {
    if (location.hash) history.replaceState(history.state, '', location.pathname)
  }, [])
  return code
}
