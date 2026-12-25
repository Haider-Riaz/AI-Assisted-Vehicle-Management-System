import Car from '../components/Car.jsx'
import { add_days, days_between, today } from '../lib/dates.js'
import { short_date } from '../lib/format.js'
import { useWidth } from '../lib/motion.js'

const reach = 90
const road_y = 168

// reminders by distance in days
export default function RoadAhead({ items, names, on_select }) {
  const [ref, width] = useWidth()
  const begin = 110
  const at_x = (days) => begin + (days / reach) * (width - begin - 150)
  const ends = [0, 0, 0]
  const signs = items
    .filter((item) => item.days !== null && item.days >= 0 && item.days <= reach)
    .map((item) => {
      const x = at_x(item.days)
      const free = ends.findIndex((end) => end <= x)
      const level = free < 0 ? 2 : free
      ends[level] = x + 190
      return { ...item, x, y: level * 54 }
    })

  return (
    <div ref={ref} className="relative hidden overflow-hidden sm:block" style={{ height: 250 }}>
      {width > 0 && (
        <>
          <div
            className="extend bg-sunken absolute inset-x-0 h-14 [animation-duration:1.4s]"
            style={{ top: road_y }}
          >
            <div className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 bg-[repeating-linear-gradient(90deg,var(--muted)_0_26px,transparent_26px_50px)] opacity-45" />
          </div>
          <span className="settle absolute left-3 w-20" style={{ top: road_y + 9 }}>
            <Car className="block w-full" />
          </span>
          {[30, 60, 90].map((days) => (
            <span
              key={days}
              className="figures text-muted absolute text-[11px]"
              style={{ left: at_x(days), top: road_y + 62, transform: 'translateX(-50%)' }}
            >
              {short_date(add_days(today, days))}
            </span>
          ))}
          <span className="text-muted absolute left-5 text-xs" style={{ top: road_y + 62 }}>
            Today
          </span>
          {signs.map((sign, i) => (
            <button
              key={sign.id}
              type="button"
              onClick={() => on_select(sign)}
              className="sign absolute flex items-start text-left"
              style={{
                left: sign.x,
                top: sign.y,
                height: road_y - sign.y + 6,
                animationDelay: `${500 + i * 180}ms`,
              }}
            >
              <span className="bg-accent absolute top-0 left-0 h-full w-[2px]" />
              <span
                className={`block border px-3 py-1.5 whitespace-nowrap transition-colors duration-300 ${sign.soon ? 'border-accent bg-accent-soft' : 'border-accent bg-canvas hover:bg-accent-soft'}`}
              >
                <span className="block text-xs font-semibold">{sign.title}</span>
                <span className="text-muted block text-[11px]">
                  {names[sign.car]}, {short_date(sign.date)}
                  <span className="sr-only">, in {days_between(today, sign.date)} days</span>
                </span>
              </span>
            </button>
          ))}
        </>
      )}
    </div>
  )
}
