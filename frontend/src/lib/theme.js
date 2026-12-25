import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { is_still } from './motion.js'

const listeners = new Set()
const read = () => document.documentElement.dataset.theme

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function apply(theme) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem('theme', theme)
  } catch {
    // storage blocked
  }
  listeners.forEach((listener) => listener())
}

export const useTheme = () => useSyncExternalStore(subscribe, read)

// circular reveal
export function toggle_theme(event) {
  const next = read() === 'dark' ? 'light' : 'dark'
  if (!document.startViewTransition || is_still()) return apply(next)

  const box = event.currentTarget.getBoundingClientRect()
  const x = box.left + box.width / 2
  const y = box.top + box.height / 2
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))

  document
    .startViewTransition(() => flushSync(() => apply(next)))
    .ready.then(() =>
      document.documentElement.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        {
          duration: 650,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      ),
    )
    .catch(() => {})
}
