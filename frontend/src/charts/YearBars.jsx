import { month_name } from '../lib/dates.js'
import { pkr } from '../lib/format.js'

const height = 220

export default function YearBars({ year, items, categories, selected, on_select }) {
  const months = Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`
    const rows = items.filter((item) => item.month === key)
    const parts = categories.map((category) =>
      rows.filter((item) => item.category === category).reduce((sum, item) => sum + item.amount, 0),
    )
    return { key, parts, total: parts.reduce((sum, part) => sum + part, 0) }
  })
  const largest = Math.max(1, ...months.map((month) => month.total))

  return (
    <div>
      <div className="grid grid-cols-12 items-end gap-1 sm:gap-3">
        {months.map((month, i) => {
          const chosen = month.key === selected
          return (
            <button
              key={month.key}
              type="button"
              aria-pressed={chosen}
              title={pkr(month.total)}
              onClick={() => on_select(chosen ? '' : month.key)}
              className="group"
            >
              <span className="sr-only">
                {month_name(month.key)}, {pkr(month.total)}
              </span>
              <span aria-hidden="true" className="flex flex-col justify-end" style={{ height }}>
                <span className="figures text-muted mb-1.5 hidden text-center text-[11px] md:block">
                  {month.total ? `${Math.round(month.total / 1000)}k` : ''}
                </span>
                <span
                  className={`rise flex flex-col-reverse transition-opacity duration-300 ${selected && !chosen ? 'opacity-35 group-hover:opacity-70' : ''}`}
                  style={{
                    height: (month.total / largest) * (height - 24),
                    animationDelay: `${i * 60}ms`,
                  }}
                >
                  {month.parts.map((part, n) =>
                    part ? (
                      <span
                        key={categories[n]}
                        style={{ flexGrow: part, flexBasis: 0, background: `var(--tone-${n + 1})` }}
                      />
                    ) : null,
                  )}
                </span>
              </span>
              <span
                aria-hidden="true"
                className={`border-line block border-t pt-2 text-[11px] sm:text-xs ${chosen ? 'text-accent-ink font-semibold' : 'text-muted'}`}
              >
                <span className="sm:hidden">{month_name(month.key, 'narrow')}</span>
                <span className="hidden sm:inline">{month_name(month.key, 'short')}</span>
              </span>
            </button>
          )
        })}
      </div>
      <ul className="text-muted mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs">
        {categories.map((category, n) => (
          <li key={category} className="flex items-center gap-2">
            <span className="size-2.5" style={{ background: `var(--tone-${n + 1})` }} /> {category}
          </li>
        ))}
      </ul>
    </div>
  )
}
