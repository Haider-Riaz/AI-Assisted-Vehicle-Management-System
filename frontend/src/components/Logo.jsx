// shape
export const mark_path =
  'M4 58 L27 10 C29.6 4.6 36 4.6 38.4 10 L50 37 C54.5 47.5 60 53 70 58 L58 58 C48 56 43 50 39 40 L33.6 26 C33 24.4 31.4 24.4 30.7 26 L15.5 58 Z'

export function LogoMark({ className = 'h-7' }) {
  return (
    <svg viewBox="2 4 70 56" className={className} aria-hidden="true">
      <path d={mark_path} fill="currentColor" />
      <circle cx="30.5" cy="47" r="5" fill="var(--accent)" />
    </svg>
  )
}

export function Wordmark({ className = 'text-lg' }) {
  return (
    <span className={`display ${className}`}>
      apexfleet<span className="text-accent-ink">.ai</span>
    </span>
  )
}

export default function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className="h-6" />
      <Wordmark />
    </span>
  )
}
