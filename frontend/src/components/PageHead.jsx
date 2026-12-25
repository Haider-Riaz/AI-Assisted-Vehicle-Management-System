export default function PageHead({ title, note, children }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div>
        <h1 className="display text-3xl">{title}</h1>
        {note && <p className="text-muted mt-2 text-sm">{note}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3 print:hidden">{children}</div>
    </div>
  )
}
