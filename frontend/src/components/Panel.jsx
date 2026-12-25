export default function Panel({ title, note, action, className = '', children }) {
  return (
    <section className={`min-w-0 ${className}`}>
      <header className="border-ink mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-t pt-3">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {note && <p className="text-muted mt-0.5 text-sm">{note}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}
