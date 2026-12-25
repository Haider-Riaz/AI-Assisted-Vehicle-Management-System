import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import Car from './Car.jsx'
import { is_still } from '../lib/motion.js'

const burnout = 0.65
const travel = 1.9
const print_life = 3

// soft puff
function make_puff(color) {
  const puff = document.createElement('canvas')
  puff.width = 64
  puff.height = 64
  const context = puff.getContext('2d')
  const fade = context.createRadialGradient(32, 32, 0, 32, 32, 32)
  fade.addColorStop(0, `rgb(${color} / 0.26)`)
  fade.addColorStop(0.5, `rgb(${color} / 0.12)`)
  fade.addColorStop(1, `rgb(${color} / 0)`)
  context.fillStyle = fade
  context.fillRect(0, 0, 64, 64)
  return puff
}

// tread blocks
function draw_tread(context, prints, seconds, rubber) {
  const gone = [0, 0]
  prints.forEach((mark, i) => {
    const side = i % 2
    const dx = mark.to.x - mark.from.x
    const dy = mark.to.y - mark.from.y
    const length = Math.hypot(dx, dy)
    const left = Math.min(1, print_life - (seconds - mark.born))
    if (left > 0 && length > 0) {
      const nx = (-dy / length) * mark.width * 0.5
      const ny = (dx / length) * mark.width * 0.5
      context.strokeStyle = `rgb(${rubber} / ${0.42 * left})`
      context.lineWidth = 2
      context.beginPath()
      for (let at = (5 - (gone[side] % 5)) % 5; at < length; at += 5) {
        const x = mark.from.x + (dx * at) / length
        const y = mark.from.y + (dy * at) / length
        context.moveTo(x - nx, y - ny)
        context.lineTo(x + (dx / length) * 2.5, y + (dy / length) * 2.5)
        context.lineTo(x + nx, y + ny)
      }
      context.stroke()
    }
    gone[side] += length
  })
}

export default function CarButton() {
  const { pathname } = useLocation()
  const at_top = !/^\/(personal|dealer)/.test(pathname)
  const button_ref = useRef(null)
  const car_ref = useRef(null)
  const canvas_ref = useRef(null)
  const frame_ref = useRef(0)
  const heading_ref = useRef(0)
  const [heading, set_heading] = useState(0)
  const [driving, set_driving] = useState(false)

  // aim at the far corner
  useEffect(() => {
    const aim = () => {
      const box = button_ref.current.getBoundingClientRect()
      const x = box.left + box.width / 2
      const y = box.top + box.height / 2
      heading_ref.current = Math.atan2(
        (at_top ? innerHeight : 0) - y,
        (at_top ? 0 : innerWidth) - x,
      )
      set_heading(heading_ref.current)
    }
    aim()
    addEventListener('resize', aim)
    return () => removeEventListener('resize', aim)
  }, [at_top])

  useEffect(() => () => cancelAnimationFrame(frame_ref.current), [])

  function drive() {
    if (driving || is_still()) return
    cancelAnimationFrame(frame_ref.current)
    set_driving(true)

    const canvas = canvas_ref.current
    const context = canvas.getContext('2d')
    const car = car_ref.current
    const ratio = Math.min(devicePixelRatio || 1, 2)
    canvas.width = innerWidth * ratio
    canvas.height = innerHeight * ratio
    context.setTransform(ratio, 0, 0, ratio, 0, 0)

    const box = button_ref.current.getBoundingClientRect()
    const from = { x: box.left + box.width / 2, y: box.top + box.height / 2 }
    const reach =
      Math.hypot((at_top ? 0 : innerWidth) - from.x, (at_top ? innerHeight : 0) - from.y) + 190
    const base = car.offsetWidth / 120
    const largest = innerWidth < 640 ? 1.5 : 2.3
    const ahead = { x: Math.cos(heading), y: Math.sin(heading) }
    const dark = document.documentElement.dataset.theme === 'dark'
    const puff = make_puff(dark ? '176 200 220' : '128 156 180')
    const rubber = dark ? '150 178 202' : '12 31 51'
    const began = performance.now()
    let smoke = []
    const prints = []
    let last = began
    let wheels = null
    let home = false

    const locate = (seconds) => {
      const share = Math.min(Math.max((seconds - burnout) / travel, 0), 1)
      const run = share ** 2.1 * reach
      const slide = Math.sin(share * Math.PI * 5) * 24 * (1 - share) * Math.min(share * 6, 1)
      const shake = seconds < burnout ? Math.sin(seconds * 95) * 1.3 : 0
      return {
        x: from.x + ahead.x * run - ahead.y * (slide + shake),
        y: from.y + ahead.y * run + ahead.x * (slide + shake),
        turn: heading + Math.cos(share * Math.PI * 5) * 0.17 * (1 - share) * Math.min(share * 6, 1),
        scale: 1 + (largest - 1) * Math.min(share * 2.4, 1) ** 0.7,
        share,
      }
    }

    function tick(now) {
      const seconds = (now - began) / 1000
      const delta = Math.min((now - last) / 1000, 0.05)
      last = now
      const place = locate(seconds)
      const size = base * place.scale
      context.clearRect(0, 0, innerWidth, innerHeight)

      if (place.share < 1) {
        car.style.transform = `translate(${place.x - from.x}px, ${place.y - from.y}px) rotate(${place.turn}rad) scale(${place.scale})`
        const cos = Math.cos(place.turn)
        const sin = Math.sin(place.turn)
        const next = [-1, 1].map((side) => {
          const back = -31 * size
          const across = side * 22.5 * size
          return { x: place.x + back * cos - across * sin, y: place.y + back * sin + across * cos }
        })
        if (wheels && place.share > 0) {
          next.forEach((wheel, i) =>
            prints.push({ from: wheels[i], to: wheel, width: 7 * size, born: seconds }),
          )
        }
        wheels = next

        // new smoke
        next.forEach((wheel) => {
          const amount = Math.random() < delta * (place.share < 0.55 ? 75 : 45) ? 1 : 0
          for (let i = 0; i < amount; i += 1) {
            const push = seconds < burnout ? 70 : 30
            smoke.push({
              x: wheel.x + (Math.random() - 0.5) * 8,
              y: wheel.y + (Math.random() - 0.5) * 8,
              vx: -ahead.x * push * Math.random() + (Math.random() - 0.5) * 46,
              vy: -ahead.y * push * Math.random() + (Math.random() - 0.5) * 46 - 10,
              size: (7 + Math.random() * 7) * place.scale,
              grow: 22 + Math.random() * 26,
              born: seconds,
              life: 1.1 + Math.random() * 1.1,
            })
          }
        })
      } else if (!home) {
        home = true
        car.style.transform = `rotate(${heading_ref.current}rad)`
        set_driving(false)
      }

      // tyre prints
      context.lineCap = 'butt'
      prints.forEach((mark) => {
        const age = seconds - mark.born
        const left = Math.min(1, (print_life - age) / 1)
        if (left <= 0) return
        context.strokeStyle = `rgb(${rubber} / ${0.2 * left})`
        context.lineWidth = mark.width
        context.beginPath()
        context.moveTo(mark.from.x, mark.from.y)
        context.lineTo(mark.to.x, mark.to.y)
        context.stroke()
      })
      draw_tread(context, prints, seconds, rubber)

      // smoke
      smoke = smoke.filter((cloud) => seconds - cloud.born < cloud.life)
      smoke.forEach((cloud) => {
        const age = seconds - cloud.born
        const slow = Math.exp(-1.6 * delta)
        cloud.vx *= slow
        cloud.vy *= slow
        cloud.x += cloud.vx * delta
        cloud.y += cloud.vy * delta
        const radius = cloud.size + cloud.grow * age
        context.globalAlpha = Math.min(age * 9, 1) * (1 - age / cloud.life)
        context.drawImage(puff, cloud.x - radius, cloud.y - radius, radius * 2, radius * 2)
      })
      context.globalAlpha = 1

      // headlights
      if (place.share < 1) {
        context.save()
        context.translate(place.x, place.y)
        context.rotate(place.turn)
        context.scale(size, size)
        const beam = context.createLinearGradient(52, 0, 190, 0)
        const light = dark ? '190 228 252' : '38 141 217'
        beam.addColorStop(0, `rgb(${light} / ${dark ? 0.32 : 0.2})`)
        beam.addColorStop(1, `rgb(${light} / 0)`)
        context.fillStyle = beam
        ;[-14, 14].forEach((y) => {
          context.beginPath()
          context.moveTo(52, y - 3)
          context.lineTo(190, y - 30)
          context.lineTo(190, y + 30)
          context.lineTo(52, y + 3)
          context.fill()
        })
        context.restore()
      }

      if (seconds < burnout + travel + print_life) frame_ref.current = requestAnimationFrame(tick)
      else context.clearRect(0, 0, innerWidth, innerHeight)
    }

    frame_ref.current = requestAnimationFrame(tick)
  }

  return (
    <>
      <canvas
        ref={canvas_ref}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 h-dvh w-screen"
      />
      <button
        ref={button_ref}
        type="button"
        onClick={drive}
        disabled={driving}
        aria-label="Drive the car across the page"
        className={`group fixed z-30 grid size-16 place-items-center rounded-full print:hidden ${at_top ? 'top-4 right-4 lg:top-6 lg:right-6' : 'bottom-4 left-4 lg:bottom-(--car-bottom) lg:left-5'}`}
      >
        <span
          ref={car_ref}
          className="block w-14 will-change-transform"
          style={{ transform: `rotate(${heading}rad)` }}
        >
          <span
            className={`block ${driving ? '' : 'car-idle group-hover:[animation-play-state:paused]'}`}
          >
            <Car className="block w-full" />
          </span>
        </span>
      </button>
    </>
  )
}
