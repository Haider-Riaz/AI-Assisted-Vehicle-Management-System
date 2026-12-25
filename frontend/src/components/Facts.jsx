export default function Facts({ items }) {
  return (
    <dl className="divide-line border-line divide-y border-y text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-6 py-2.5">
          <dt className="text-muted">{label}</dt>
          <dd className="text-right font-medium">{value || 'Not given'}</dd>
        </div>
      ))}
    </dl>
  )
}
