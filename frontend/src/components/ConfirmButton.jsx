import { useEffect, useState } from 'react'

export default function ConfirmButton({ children, confirm, on_confirm }) {
  const [asking, set_asking] = useState(false)

  useEffect(() => {
    if (!asking) return
    const timer = setTimeout(() => set_asking(false), 4000)
    return () => clearTimeout(timer)
  }, [asking])

  return (
    <button
      type="button"
      onClick={() => (asking ? on_confirm() : set_asking(true))}
      className={`rounded px-4 py-2.5 text-sm font-semibold transition-colors duration-300 ${asking ? 'bg-loss text-canvas' : 'text-loss hover:bg-loss-soft'}`}
    >
      {asking ? confirm : children}
    </button>
  )
}
