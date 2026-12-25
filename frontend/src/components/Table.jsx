import ScrollArea from './ScrollArea.jsx'

export default function Table({
  label,
  heads,
  empty,
  count,
  tall,
  min = 'min-w-[640px]',
  children,
}) {
  return (
    <ScrollArea label={label} className={`border-line border-y ${tall ? 'max-h-[560px]' : ''}`}>
      <table className={`w-full text-sm ${min}`}>
        <thead className="bg-canvas sticky top-0 z-[1] text-left">
          <tr className="*:border-line *:border-b *:py-3 *:pr-4 *:font-normal">
            {heads.map((head) => {
              const right = head.endsWith('>')
              return (
                <th key={head} className={`label ${right ? 'text-right' : ''}`}>
                  {right ? head.slice(0, -1) : head}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody className="divide-line [&>tr:hover]:bg-accent-soft/50 divide-y [&>tr]:transition-colors [&>tr]:duration-300 [&>tr>td]:py-3 [&>tr>td]:pr-4">
          {children}
        </tbody>
      </table>
      {count === 0 && <p className="text-muted py-8 text-sm">{empty}</p>}
    </ScrollArea>
  )
}

export function RowButton({ children, ...rest }) {
  return (
    <button
      type="button"
      className="hover:text-accent-ink text-left font-medium underline-offset-4 transition-colors hover:underline"
      {...rest}
    >
      {children}
    </button>
  )
}
