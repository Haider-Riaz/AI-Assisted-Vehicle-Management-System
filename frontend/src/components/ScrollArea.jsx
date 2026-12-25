export default function ScrollArea({ label, className = '', children }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={`focus-visible:outline-accent overflow-auto focus-visible:outline-2 ${className}`}
    >
      {children}
    </div>
  )
}
