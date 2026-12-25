import { useState } from 'react'
import { useWidth } from '../lib/motion.js'
import { millions } from '../lib/format.js'
import Tip from './Tip.jsx'

const height = 380
const edge = { top: 20, right: 16, bottom: 44, left: 44 }
const slow_after = 60

export default function StockAge({ items, selected, on_select }) {
  const [ref, width] = useWidth()
  const [active, set_active] = useState(null)
  const profits = items.map((item) => item.profit / 1e6)
  const spread = Math.max(1, ...profits, 0) - Math.min(0, ...profits)
  const power = 10 ** Math.floor(Math.log10(spread / 6))
  const unit = [1, 2, 5, 10].map((n) => n * power).find((n) => spread / n <= 6)
  const high = Math.max(unit, Math.ceil((Math.max(0, ...profits) + unit * 0.2) / unit) * unit)
  const low = Math.min(-unit, Math.floor(Math.min(0, ...profits) / unit) * unit)
  const longest = Math.max(120, Math.ceil(Math.max(0, ...items.map((item) => item.days)) / 30) * 30)
  const ticks = Array.from(
    { length: Math.round((high - low) / unit) + 1 },
    (_, i) => low + i * unit,
  )
  const at_x = (days) => edge.left + (days / longest) * (width - edge.left - edge.right)
  const at_y = (value) =>
    edge.top + ((high - value / 1e6) / (high - low)) * (height - edge.top - edge.bottom)

  return (
    <div ref={ref} className="relative" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="group"
          aria-label="Days in stock against expected profit. Choose a car to see its costs."
        >
          <rect
            className="settle"
            x={at_x(slow_after)}
            y={edge.top}
            width={at_x(longest) - at_x(slow_after)}
            height={height - edge.top - edge.bottom}
            fill="var(--sunken)"
            fillOpacity="0.6"
          />
          <text
            x={at_x(longest) - 10}
            y={edge.top + 20}
            textAnchor="end"
            className="fill-muted text-xs"
          >
            Over {slow_after} days
          </text>
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={edge.left}
                x2={width - edge.right}
                y1={at_y(tick * 1e6)}
                y2={at_y(tick * 1e6)}
                stroke={tick ? 'var(--line)' : 'var(--ink)'}
                strokeOpacity={tick ? 1 : 0.5}
              />
              <text x={0} y={at_y(tick * 1e6) + 4} className="figures fill-muted text-[11px]">
                {tick ? `${tick < 0 ? '−' : ''}${Number(Math.abs(tick).toFixed(2))}m` : 0}
              </text>
            </g>
          ))}
          {[0, 0.25, 0.5, 0.75, 1]
            .map((share) => share * longest)
            .map((tick) => (
              <text
                key={tick}
                x={at_x(tick)}
                y={height - 24}
                textAnchor={tick === longest ? 'end' : 'middle'}
                className="figures fill-muted text-[11px]"
              >
                {tick}
              </text>
            ))}
          <text x={at_x(60)} y={height - 4} textAnchor="middle" className="fill-muted text-xs">
            Days in stock
          </text>
          {items.map((item) => {
            const chosen = item.id === selected
            const tone = item.profit < 0 ? 'var(--loss)' : 'var(--accent)'
            const props = { x: at_x(item.days), y: at_y(item.profit) }
            return (
              <g
                key={item.id}
                role="button"
                tabIndex={0}
                aria-pressed={chosen}
                aria-label={`${item.name}, ${item.days} days, ${millions(Math.abs(item.profit))} ${item.profit < 0 ? 'loss' : 'profit'}`}
                className="cursor-pointer"
                onClick={() => on_select(item.id)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.preventDefault()
                  on_select(item.id)
                }}
                onPointerEnter={() => set_active(item)}
                onPointerLeave={() => set_active(null)}
                onFocus={() => set_active(item)}
                onBlur={() => set_active(null)}
              >
                <circle cx={props.x} cy={props.y} r="18" fill="transparent" />
                <circle
                  cx={props.x}
                  cy={props.y}
                  r="15"
                  fill="none"
                  stroke={tone}
                  className="transition-opacity duration-500"
                  opacity={chosen ? 1 : 0}
                />
                <circle
                  className="pop"
                  style={{ animationDelay: `${300 + item.days * (1900 / longest)}ms` }}
                  cx={props.x}
                  cy={props.y}
                  r="8"
                  fill={item.imported ? tone : 'var(--canvas)'}
                  stroke={tone}
                  strokeWidth="2.5"
                />
              </g>
            )
          })}
        </svg>
      )}
      {active && (
        <Tip x={at_x(active.days)} y={at_y(active.profit) - 6} width={width}>
          <p className="font-semibold">{active.name}</p>
          <p className={`figures mt-1 ${active.profit < 0 ? 'text-loss' : 'text-accent-ink'}`}>
            {millions(Math.abs(active.profit))} {active.profit < 0 ? 'loss' : 'profit'}
          </p>
          <p className="figures text-muted mt-0.5">{active.days} days</p>
        </Tip>
      )}
    </div>
  )
}
