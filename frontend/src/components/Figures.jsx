import { useCount } from '../lib/motion.js'

function Figure({ label, value, format, note, late, main, last }) {
  const shown = useCount(value)

  return (
    <div
      className={`bg-canvas py-5 pr-4 ${main ? 'col-span-2' : last ? 'col-span-2 xl:col-span-1 xl:pl-6' : 'odd:pl-4 xl:pl-6'}`}
    >
      <dt className="label">{label}</dt>
      <dd
        className={`figures mt-2 font-medium ${main ? 'text-4xl sm:text-5xl' : 'text-xl sm:text-2xl'}`}
      >
        {format(shown)}
      </dd>
      <dd className={`mt-2 text-sm ${late ? 'text-loss' : 'text-muted'}`}>{note}</dd>
    </div>
  )
}

export default function Figures({ items }) {
  return (
    <dl className="border-line bg-line grid grid-cols-2 gap-px border-y xl:grid-cols-5">
      {items.map((item, i) => (
        <Figure key={item.label} {...item} main={i === 0} last={i === items.length - 1} />
      ))}
    </dl>
  )
}
