import { useId } from 'react'

export default function Field({ label, error, hint, trailing, ...rest }) {
  const field_id = useId()
  const note_id = `${field_id}-note`
  const note = error || hint

  return (
    <div>
      <label htmlFor={field_id} className="text-muted text-sm font-medium">
        {label}
      </label>
      <div
        data-road
        className={`focus-within:border-accent flex items-center border-b transition-colors duration-300 ${error ? 'border-loss' : 'border-line'}`}
      >
        <input
          id={field_id}
          aria-invalid={Boolean(error)}
          aria-describedby={note ? note_id : undefined}
          className="text-ink placeholder:text-muted/60 min-w-0 flex-1 bg-transparent py-2.5 text-base outline-none"
          {...rest}
        />
        {trailing}
      </div>
      {note && (
        <p id={note_id} className={`mt-1.5 text-xs ${error ? 'text-loss' : 'text-muted'}`}>
          {note}
        </p>
      )}
    </div>
  )
}
