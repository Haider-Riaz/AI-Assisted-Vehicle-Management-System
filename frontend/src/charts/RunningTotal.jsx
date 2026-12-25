import { useId, useState } from 'react'
import { useWidth } from '../lib/motion.js'
import { pkr } from '../lib/format.js'
import Tip from './Tip.jsx'

const short_amount = (value) =>
  value >= 1e6 ? `${value / 1e6}m` : value >= 1000 ? `${value / 1000}k` : value

const height = 280
const edge = { top: 16, right: 12, bottom: 28, left: 40 }

export default function RunningTotal({ current, previous, current_name, previous_name }) {
  const [ref, width] = useWidth()
  const [day, set_day] = useState(null)
  const reveal_id = useId()
  const days = 31
  const highest = Math.max(1000, ...previous, ...current)
  const unit = 10 ** Math.floor(Math.log10(highest / 2))
  const gap = [1, 2, 5, 10].map((n) => n * unit).find((n) => highest / n <= 5)
  const top = Math.ceil(highest / gap) * gap
  const at_x = (value) => edge.left + ((value - 1) / (days - 1)) * (width - edge.left - edge.right)
  const at_y = (value) => height - edge.bottom - (value / top) * (height - edge.top - edge.bottom)

  // stepped line
  const step = (totals) =>
    totals
      .map((total, i) => (i ? `H${at_x(i + 1)}V${at_y(total)}` : `M${at_x(1)} ${at_y(total)}`))
      .join('')

  function track(event) {
    const box = event.currentTarget.getBoundingClientRect()
    const share = (event.clientX - box.left - edge.left) / (width - edge.left - edge.right)
    set_day(Math.min(days, Math.max(1, Math.round(share * (days - 1)) + 1)))
  }

  const last = current.length
  const now = current[last - 1]
  const ticks = Array.from({ length: Math.round(top / gap) + 1 }, (_, i) => i * gap)

  return (
    <div ref={ref} className="relative" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${current_name} spending is ${pkr(now)} by day ${last}. ${previous_name} had reached ${pkr(previous[last - 1])} by the same day.`}
          onPointerMove={track}
          onPointerLeave={() => set_day(null)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={edge.left}
                x2={width - edge.right}
                y1={at_y(tick)}
                y2={at_y(tick)}
                stroke="var(--line)"
              />
              <text x={0} y={at_y(tick) + 4} className="figures fill-muted text-[11px]">
                {short_amount(tick)}
              </text>
            </g>
          ))}
          {[1, 8, 15, 22, 29].map((tick) => (
            <text
              key={tick}
              x={at_x(tick)}
              y={height - 6}
              textAnchor="middle"
              className="figures fill-muted text-[11px]"
            >
              {tick}
            </text>
          ))}
          <clipPath id={reveal_id}>
            <rect
              className="extend [animation-duration:1.8s]"
              x={edge.left}
              y="0"
              width={width - edge.left}
              height={height}
            />
          </clipPath>
          <g clipPath={`url(#${reveal_id})`}>
            <path
              d={step(previous)}
              fill="none"
              stroke="var(--muted)"
              strokeOpacity="0.55"
              strokeWidth="1.5"
            />
            <path
              d={`${step(current)}V${at_y(0)}H${at_x(1)}Z`}
              fill="var(--accent-soft)"
              fillOpacity="0.55"
            />
            <path d={step(current)} fill="none" stroke="var(--accent)" strokeWidth="2.5" />
          </g>
          <circle
            className="pop"
            style={{ animationDelay: '1.25s' }}
            cx={at_x(last)}
            cy={at_y(now)}
            r="5"
            fill="var(--accent)"
            stroke="var(--canvas)"
            strokeWidth="2"
          />
          <text
            x={at_x(last) + (last > 6 ? -9 : 9)}
            y={at_y(now) - 10}
            textAnchor={last > 6 ? 'end' : 'start'}
            className="settle fill-accent-ink text-xs font-semibold"
            style={{ animationDelay: '1.4s' }}
          >
            {current_name}
          </text>
          <text
            x={width - edge.right}
            y={at_y(previous[previous.length - 1]) - 9}
            textAnchor="end"
            className="settle fill-muted text-xs"
            style={{ animationDelay: '1.5s' }}
          >
            {previous_name}
          </text>
          {day && (
            <line
              x1={at_x(day)}
              x2={at_x(day)}
              y1={edge.top}
              y2={height - edge.bottom}
              stroke="var(--ink)"
              strokeOpacity="0.35"
            />
          )}
        </svg>
      )}
      {day && (
        <Tip x={at_x(day)} y={92} width={width}>
          <p className="font-semibold">Day {day}</p>
          {day <= last && (
            <p className="figures text-accent-ink mt-1">
              {current_name} {pkr(current[day - 1])}
            </p>
          )}
          {previous[day - 1] !== undefined && (
            <p className="figures text-muted mt-0.5">
              {previous_name} {pkr(previous[day - 1])}
            </p>
          )}
        </Tip>
      )}
    </div>
  )
}
