import { useEffect, useRef, useState } from 'react'

export const is_still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// element width
export function useWidth() {
  const ref = useRef(null)
  const [width, set_width] = useState(0)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => set_width(entry.contentRect.width))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  return [ref, width]
}

// number count
export function useCount(target) {
  const [value, set_value] = useState(() => (is_still() ? target : 0))

  useEffect(() => {
    if (is_still()) return set_value(target)
    let frame
    const start = performance.now()
    const tick = (now) => {
      const progress = Math.min((now - start) / 900, 1)
      set_value(target * (1 - (1 - progress) ** 4))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target])

  return value
}
