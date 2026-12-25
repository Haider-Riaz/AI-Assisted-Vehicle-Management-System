import { Check } from 'lucide-react'
import { password_rules } from '../lib/validate.js'

export default function PasswordRules({ value }) {
  return (
    <ul className="mt-3 space-y-1">
      {password_rules.map(([text, test]) => {
        const passed = test(value)
        return (
          <li
            key={text}
            className={`flex items-center gap-2 text-xs transition-colors duration-300 ${passed ? 'text-accent-ink' : 'text-muted'}`}
          >
            <Check
              className={`size-3.5 transition-opacity ${passed ? 'opacity-100' : 'opacity-25'}`}
            />
            {text}
          </li>
        )
      })}
    </ul>
  )
}
