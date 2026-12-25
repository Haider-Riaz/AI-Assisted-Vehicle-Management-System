import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import Field from './Field.jsx'

export default function PasswordField(props) {
  const [shown, set_shown] = useState(false)
  const Icon = shown ? EyeOff : Eye

  return (
    <Field
      {...props}
      type={shown ? 'text' : 'password'}
      maxLength={128}
      trailing={
        <button
          type="button"
          onClick={() => set_shown(!shown)}
          aria-label={shown ? 'Hide password' : 'Show password'}
          className="text-muted hover:text-ink grid size-9 place-items-center transition-colors"
        >
          <Icon className="size-4" strokeWidth={1.75} />
        </button>
      }
    />
  )
}
