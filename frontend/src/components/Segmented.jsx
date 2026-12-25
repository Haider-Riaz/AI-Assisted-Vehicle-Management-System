export default function Segmented({ label, options, value, on_change, className = '' }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`border-line flex rounded border p-0.5 ${className}`}
    >
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => on_change(key)}
          className={`ease-glide flex-1 rounded-[3px] px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors duration-300 ${value === key ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:text-ink'}`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}
