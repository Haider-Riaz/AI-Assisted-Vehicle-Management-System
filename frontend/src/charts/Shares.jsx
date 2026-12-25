// share bars
export default function Shares({ items, format }) {
  const largest = Math.max(1, ...items.map(([, value]) => value))

  return (
    <ul className="space-y-3.5">
      {items.map(([label, value], i) => (
        <li key={label}>
          <div className="flex justify-between gap-4 text-sm">
            <span className="text-muted">{label}</span>
            <span className="figures">{format(value)}</span>
          </div>
          <div className="bg-sunken mt-1.5 h-2">
            <span
              className="bg-accent extend block h-full"
              style={{ width: `${(value / largest) * 100}%`, animationDelay: `${i * 120}ms` }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
