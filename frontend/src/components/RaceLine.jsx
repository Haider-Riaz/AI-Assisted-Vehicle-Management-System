import { useEffect, useRef } from 'react'
import { is_still } from '../lib/motion.js'
import { mark_path } from './Logo.jsx'

const strand_count = 46
const mark_box = { x: 4, y: 6, width: 66, height: 52 }
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value))
const mix = (from, to, amount) => from + (to - from) * amount
const smooth = (value) => value * value * (3 - 2 * value)

function cubic(points, amount) {
  const rest = 1 - amount
  const weights = [rest ** 3, 3 * rest * rest * amount, 3 * rest * amount * amount, amount ** 3]
  return [0, 1].map((axis) => points.reduce((sum, point, i) => sum + point[axis] * weights[i], 0))
}

// road centre
function build_road(mark, target, width, height) {
  const narrow = width < 1024
  const at = (x, y) => [
    mark.x + (x - mark_box.x) * mark.scale,
    mark.y + (y - mark_box.y) * mark.scale,
  ]
  const [foot_x, foot_y] = at(64, 58)
  const entry = narrow
    ? [[-40, at(0, 60)[1]], [mark.x * 0.4, at(0, 66)[1]], at(5, 67)]
    : [[-mark.scale * 26, height * 1.04], [mark.x - mark.scale * 16, height * 1.02], at(-2, 82)]
  const exit = narrow
    ? [at(78, 64), [mix(foot_x, width, 0.6), at(0, 40)[1]], [width + 30, at(0, 34)[1]]]
    : [
        [mix(foot_x, target.x, 0.5), foot_y + mark.scale * 5],
        [mix(foot_x, target.x, 0.55), target.y],
        [target.x, target.y],
      ]
  const curves = [
    [...entry, at(9.7, 58), 46],
    [at(9.7, 58), at(16, 44.6), at(23, 30), at(28.8, 18), 20],
    [at(28.8, 18), at(31, 13), at(34.2, 13), at(36, 18), 12],
    [at(36, 18), at(40, 27), at(44, 38), at(46, 42), 14],
    [at(46, 42), at(50, 51), at(55, 56), at(64, 58), 12],
    [[foot_x, foot_y], ...exit, 46],
  ]
  const points = []
  curves.forEach(([a, b, c, d, count], section) => {
    for (let i = 0; i < count + (section === 5); i += 1) {
      const amount = i / count
      const [x, y] = cubic([a, b, c, d], amount)
      let spread = 5.2 * mark.scale
      let loose = 0
      if (section === 0) {
        const open = (1 - amount) ** 1.7
        spread = mix(5.2, narrow ? 16 : 34, open) * mark.scale
        loose = open
      }
      if (section === 5) {
        spread *= (1 - smooth(amount)) ** 1.3
        loose = Math.sin(amount * Math.PI) * 0.35
      }
      points.push({ x, y, spread, loose })
    }
  })
  points.forEach((point, i) => {
    point.spread *= 1 - 0.62 * Math.exp(-(((i - 72) / 9) ** 2))
    const before = points[Math.max(i - 1, 0)]
    const after = points[Math.min(i + 1, points.length - 1)]
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1
    point.nx = -(after.y - before.y) / length
    point.ny = (after.x - before.x) / length
  })
  return points
}

const strands = Array.from({ length: strand_count }, (_, i) => ({
  offset: (i / (strand_count - 1)) * 2 - 1,
  start: (i * 0.618) % 1,
  speed: 0.1 + ((i * 7) % 11) / 90,
  delay: Math.abs((i / (strand_count - 1)) * 2 - 1) * 0.22,
}))

export default function RaceLine({ leaving }) {
  const canvas_ref = useRef(null)
  const leaving_ref = useRef(false)

  useEffect(() => {
    leaving_ref.current = leaving
  }, [leaving])

  useEffect(() => {
    const canvas = canvas_ref.current
    const context = canvas.getContext('2d')
    const still = is_still()
    const shape = new Path2D(mark_path)
    const pointer = { x: -999, y: -999, force: 0, goal: 0 }
    const target = { x: 0, y: 0, ready: false }
    let frame = 0
    let began = performance.now()
    let last = began
    let clock = 0
    let boost = 0
    let width = 0
    let height = 0

    function resize() {
      const ratio = Math.min(devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = width * ratio
      canvas.height = height * ratio
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      target.ready = false
      if (still) paint(performance.now())
    }

    // road end
    function aim() {
      const active = document.activeElement?.closest?.('[data-road]')
      const field = active || document.querySelector('[data-road]')
      const slot = document.querySelector('[data-mark]')
      if (!field || !slot) return null
      const origin = canvas.getBoundingClientRect()
      const box = field.getBoundingClientRect()
      const goal = { x: box.left - origin.left, y: box.bottom - origin.top - 1 }
      const ease = target.ready && !still ? 0.09 : 1
      target.x = mix(target.x, goal.x, ease)
      target.y = mix(target.y, goal.y, ease)
      target.ready = true
      const area = slot.getBoundingClientRect()
      const scale = area.width / mark_box.width
      return { x: area.left - origin.left, y: area.top - origin.top, scale }
    }

    function paint(now) {
      const mark = aim()
      if (!mark) return
      const delta = Math.min((now - last) / 1000, 0.05)
      last = now
      boost = mix(boost, leaving_ref.current ? 1 : 0, 0.08)
      clock += delta * (1 + boost * 9)
      pointer.force = mix(pointer.force, pointer.goal, 0.08)

      const styles = getComputedStyle(document.documentElement)
      const color = (name) => styles.getPropertyValue(name).trim()
      const dark = document.documentElement.dataset.theme === 'dark'
      const [accent, deep, ink] = ['--accent', '--accent-deep', '--ink'].map(color)
      const elapsed = still ? 99 : (now - began) / 1000
      const road = build_road(mark, target, width, height)
      const total = road.length

      context.clearRect(0, 0, width, height)
      context.lineCap = 'round'
      context.lineJoin = 'round'

      const lines = strands.map((strand) =>
        road.map((point, i) => {
          const wave =
            Math.sin(i * 0.085 - clock * 0.9 + strand.offset * 2.6) * point.loose * mark.scale * 6
          const reach = strand.offset * point.spread * (1 + boost * point.loose) + wave
          let x = point.x + point.nx * reach
          let y = point.y + point.ny * reach
          if (pointer.force > 0.01) {
            const dx = x - pointer.x
            const dy = y - pointer.y
            const near = Math.exp(-(dx * dx + dy * dy) / 15000) * 34 * pointer.force
            const length = Math.hypot(dx, dy) || 1
            const hold = 0.15 + point.loose
            x += (dx / length) * near * hold
            y += (dy / length) * near * hold
          }
          return [x, y]
        }),
      )

      // strands
      lines.forEach((line, s) => {
        const strand = strands[s]
        const reveal = smooth(clamp((elapsed - strand.delay) / 2.1))
        const end = Math.floor(reveal * (total - 1))
        if (end < 2) return
        context.beginPath()
        line
          .slice(0, end + 1)
          .forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)))
        context.strokeStyle = s % 5 === 0 ? deep : accent
        context.globalAlpha = (dark ? 0.34 : 0.42) - Math.abs(strand.offset) * 0.14
        context.lineWidth = 1
        context.stroke()

        if (reveal < 1) {
          context.globalAlpha = 1
          context.lineWidth = 2.4
          context.strokeStyle = dark ? '#d5edfd' : deep
          context.beginPath()
          line
            .slice(Math.max(end - 9, 0), end + 1)
            .forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)))
          context.stroke()
        }
      })

      // solid mark
      const fill = smooth(clamp((elapsed - 1.45) / 0.8))
      if (fill > 0) {
        context.save()
        context.translate(mark.x - mark_box.x * mark.scale, mark.y - mark_box.y * mark.scale)
        context.scale(mark.scale, mark.scale)
        context.globalAlpha = fill
        context.fillStyle = ink
        context.fill(shape)
        context.restore()
      }

      // headlights
      lines.forEach((line, s) => {
        if (still || elapsed < 1.6 || s % 2) return
        const strand = strands[s]
        const head = Math.floor(((strand.start + clock * strand.speed) % 1.12) * total)
        const tail = Math.max(head - 10 - Math.round(boost * 26), 0)
        const part = line.slice(tail, Math.min(head, total))
        if (part.length < 2) return
        context.beginPath()
        part.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)))
        context.globalAlpha = clamp((elapsed - 1.6) / 0.8) * 0.95
        context.strokeStyle = dark && s % 6 === 0 ? '#d5edfd' : accent
        context.lineWidth = 1.9
        context.stroke()
      })

      // apex point
      const land = clamp((elapsed - 2) / 0.55)
      if (land > 0) {
        const x = mark.x + (30.5 - mark_box.x) * mark.scale
        const y = mark.y + (47 - mark_box.y) * mark.scale
        const bounce = 1 + Math.sin(land * Math.PI) * 0.45
        const drop = (1 - smooth(land)) * mark.scale * -16
        context.globalAlpha = land
        context.fillStyle = accent
        context.beginPath()
        context.arc(x, y + drop, 5 * mark.scale * bounce * smooth(land), 0, Math.PI * 2)
        context.fill()
        const ring = still ? 1 : ((elapsed - 2.3) % 5) / 1.5
        if (ring > 0 && ring < 1) {
          context.globalAlpha = (1 - ring) * 0.5
          context.strokeStyle = accent
          context.lineWidth = 1.2
          context.beginPath()
          context.arc(x, y, mark.scale * (5 + ring * 30), 0, Math.PI * 2)
          context.stroke()
        }
      }
      context.globalAlpha = 1
    }

    function loop(now) {
      paint(now)
      frame = requestAnimationFrame(loop)
    }

    function move(event) {
      const origin = canvas.getBoundingClientRect()
      pointer.x = event.clientX - origin.left
      pointer.y = event.clientY - origin.top
      pointer.goal = event.pointerType === 'touch' ? 0 : 1
    }
    const leave = () => (pointer.goal = 0)
    const repaint = () => requestAnimationFrame(paint)

    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()
    began = performance.now()

    if (still) {
      const themes = new MutationObserver(repaint)
      themes.observe(document.documentElement, { attributeFilter: ['data-theme'] })
      document.addEventListener('focusin', repaint)
      repaint()
      return () => {
        observer.disconnect()
        themes.disconnect()
        document.removeEventListener('focusin', repaint)
      }
    }

    addEventListener('pointermove', move)
    document.documentElement.addEventListener('pointerleave', leave)
    frame = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', leave)
    }
  }, [])

  return (
    <canvas
      ref={canvas_ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    />
  )
}
