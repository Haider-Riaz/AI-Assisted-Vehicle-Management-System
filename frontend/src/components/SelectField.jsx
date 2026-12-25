import { useId } from 'react'
import { ChevronDown } from 'lucide-react'

export default function SelectField({ label, error, options, blank, ...rest }) {
  const field_id = useId()

  return (
    <div>
      <label htmlFor={field_id} className="text-muted text-sm font-medium">
        {label}
      </label>
      <div
        className={`focus-within:border-accent relative border-b transition-colors duration-300 ${error ? 'border-loss' : 'border-line'}`}
      >
        <select
          id={field_id}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${field_id}-note` : undefined}
          className="text-ink *:bg-surface w-full appearance-none bg-transparent py-2.5 pr-8 text-base outline-none"
          {...rest}
        >
          {blank && <option value="">{blank}</option>}
          {options.map((option) => {
            const [value, text] = Array.isArray(option) ? option : [option, option]
            return (
              <option key={value} value={value}>
                {text}
              </option>
            )
          })}
        </select>
        <ChevronDown className="text-muted pointer-events-none absolute top-1/2 right-1 size-4 -translate-y-1/2" />
      </div>
      {error && (
        <p id={`${field_id}-note`} className="text-loss mt-1.5 text-xs">
          {error}
        </p>
      )}
    </div>
  )
}
