export default function Tip({ x, y, width, children }) {
  return (
    <div
      className="border-line bg-surface ease-glide pointer-events-none absolute z-10 rounded border px-3 py-2 text-xs whitespace-nowrap transition-[left,top] duration-150"
      style={{
        left: Math.min(Math.max(x, 90), width - 90),
        top: y,
        transform: 'translate(-50%, calc(-100% - 12px))',
      }}
    >
      {children}
    </div>
  )
}
