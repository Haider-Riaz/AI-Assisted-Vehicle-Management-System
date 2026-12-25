import { millions, short_millions } from '../lib/format.js'

export default function LandedSteps({ car }) {
  const widest = Math.max(car.landed, car.asking, 1)
  const share = (value) => `${(value / widest) * 100}%`
  let reached = 0
  const rows = car.parts.map((cost) => {
    const row = { ...cost, start: reached }
    reached += cost.amount
    return row
  })

  return (
    <div key={car.id}>
      <ol className="space-y-3.5">
        {rows.map((row) => (
          <li key={row.label}>
            <div className="flex justify-between gap-4 text-sm">
              <span className="text-muted">{row.label}</span>
              <span className="figures">{short_millions(row.amount)}</span>
            </div>
            <div className="bg-sunken relative mt-1.5 h-2">
              <span
                className="bg-accent extend absolute inset-y-0 min-w-[2px]"
                style={{
                  left: share(row.start),
                  width: share(row.amount),
                  animationDelay: `${(row.start / car.landed) * 1600}ms`,
                  animationDuration: `${Math.max((row.amount / car.landed) * 1600, 120)}ms`,
                  animationTimingFunction: 'linear',
                }}
              />
            </div>
          </li>
        ))}
      </ol>
      <dl className="border-line mt-5 space-y-2 border-t pt-4 text-sm">
        <div className="flex justify-between font-semibold">
          <dt>{car.imported ? 'Landed cost' : 'Total cost'}</dt>
          <dd className="figures">{millions(car.landed)}</dd>
        </div>
        {car.asking > 0 && (
          <>
            <div className="text-muted flex justify-between">
              <dt>Asking price</dt>
              <dd className="figures">{millions(car.asking)}</dd>
            </div>
            <div
              className={`flex justify-between font-semibold ${car.profit < 0 ? 'text-loss' : 'text-accent-ink'}`}
            >
              <dt>{car.profit < 0 ? 'Expected loss' : 'Expected profit'}</dt>
              <dd className="figures">{millions(Math.abs(car.profit))}</dd>
            </div>
          </>
        )}
      </dl>
    </div>
  )
}
