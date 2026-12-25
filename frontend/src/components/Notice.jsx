export default function Notice({ children, tone = 'loss' }) {
  if (!children) return null
  const loss = tone === 'loss'
  return (
    <p
      role={loss ? 'alert' : 'status'}
      className={`settle border-l-2 py-1 pl-3 text-sm ${loss ? 'border-loss text-loss' : 'border-accent text-ink'}`}
    >
      {children}
    </p>
  )
}
