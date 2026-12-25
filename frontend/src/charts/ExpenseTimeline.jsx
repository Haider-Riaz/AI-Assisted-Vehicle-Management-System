import { useState } from 'react'
import { useWidth } from '../lib/motion.js'
import { pkr, short_date } from '../lib/format.js'
import { add_days, add_months } from '../lib/dates.js'
import Tip from './Tip.jsx'

const row_height = 58
const left = 88
const right = 18

export default function ExpenseTimeline({ items, categories, names, from, to, car }) {
  const [ref, width] = useWidth()
  const [active, set_active] = useState(null)
  const height = categories.length * row_height + 30
  const start = Date.parse(from)
  const span = Date.parse(to) - start
  const scale = width < 560 ? 0.5 : 1
  const largest = Math.max(1, ...items.map((item) => item.amount))
  const at_x = (date) => left + ((Date.parse(date) - start) / span) * (width - left - right)
  const at_y = (item) => categories.indexOf(item.category) * row_height + row_height / 2
  const months = [add_months(`${to.slice(0, 7)}-01`, -1), `${to.slice(0, 7)}-01`]
  const weeks = months
    .flatMap((month) => [month, add_days(month, 14)])
    .filter((date) => date >= from && date <= to)

  return (
    <div ref={ref} className="relative" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="group"
          aria-label="Expenses by date and category, sized by amount"
        >
          {categories.map((category, i) => (
            <g key={category}>
              <line
                x1={left}
                x2={width}
                y1={i * row_height + row_height / 2}
                y2={i * row_height + row_height / 2}
                stroke="var(--line)"
              />
              <text
                x={0}
                y={i * row_height + row_height / 2 + 4}
                className="fill-muted text-[13px]"
              >
                {category}
              </text>
            </g>
          ))}
          {weeks.map((date) => (
            <g key={date}>
              <line
                x1={at_x(date)}
                x2={at_x(date)}
                y1={0}
                y2={height - 26}
                stroke="var(--line)"
                strokeDasharray="2 5"
              />
              <text
                x={at_x(date)}
                y={height - 6}
                textAnchor="middle"
                className="figures fill-muted text-[11px]"
              >
                {short_date(date)}
              </text>
            </g>
          ))}
          {items.map((item, i) => {
            const shown = !car || item.car === car
            const order = Object.keys(names).indexOf(item.car)
            const filled = order === 0
            return (
              <circle
                key={item.id}
                className="pop transition-opacity duration-500"
                style={{ animationDelay: `${300 + Math.min(i * 110, 2200)}ms` }}
                cx={at_x(item.date)}
                cy={at_y(item)}
                r={(5 + Math.sqrt(item.amount / largest) * 15) * scale}
                fill={
                  filled ? 'var(--accent)' : order === 1 ? 'var(--canvas)' : 'var(--accent-soft)'
                }
                fillOpacity={filled ? 0.82 : 1}
                stroke={filled ? 'var(--canvas)' : 'var(--accent)'}
                strokeWidth={filled ? 1 : 2}
                opacity={shown ? 1 : 0.12}
                tabIndex={shown ? 0 : -1}
                role="img"
                aria-label={`${short_date(item.date)}, ${names[item.car]}, ${item.note}, ${pkr(item.amount)}`}
                onPointerEnter={() => shown && set_active(item)}
                onPointerLeave={() => set_active(null)}
                onFocus={() => set_active(item)}
                onBlur={() => set_active(null)}
              />
            )
          })}
        </svg>
      )}
      {active && (
        <Tip x={at_x(active.date)} y={at_y(active) - 12} width={width}>
          <p className="figures font-semibold">{pkr(active.amount)}</p>
          <p className="mt-0.5">{active.note}</p>
          <p className="text-muted mt-0.5">
            {names[active.car]}, {short_date(active.date)}
          </p>
        </Tip>
      )}
    </div>
  )
}
