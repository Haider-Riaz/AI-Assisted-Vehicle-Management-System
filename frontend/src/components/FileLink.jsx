import { useState } from 'react'
import { Paperclip } from 'lucide-react'
import { open_file } from '../lib/files.js'

export default function FileLink({ value, label, children }) {
  const [failure, set_failure] = useState(null)
  const open = () => {
    set_failure(null)
    open_file(value).catch((error) => set_failure(error.message))
  }

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label={label}
        className="text-accent-ink inline-flex items-center gap-1.5 text-sm hover:underline"
      >
        <Paperclip className="size-3.5" /> {children}
      </button>
      {failure && (
        <span role="alert" className="text-loss block text-xs">
          {failure}
        </span>
      )}
    </>
  )
}
