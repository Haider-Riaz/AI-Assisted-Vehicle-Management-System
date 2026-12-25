import { Moon, Sun } from 'lucide-react'
import { toggle_theme, useTheme } from '../lib/theme.js'

export default function ThemeToggle() {
  const dark = useTheme() === 'dark'
  const Icon = dark ? Sun : Moon

  return (
    <button
      type="button"
      onClick={toggle_theme}
      aria-label={dark ? 'Use light mode' : 'Use dark mode'}
      className="border-line text-muted hover:border-accent hover:text-ink grid size-9 place-items-center rounded border transition-colors duration-300"
    >
      <Icon className="size-4" strokeWidth={1.75} />
    </button>
  )
}
