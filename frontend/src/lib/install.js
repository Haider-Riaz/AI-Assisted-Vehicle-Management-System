import { useSyncExternalStore } from 'react'

let offer = null
const listeners = new Set()
const tell = () => listeners.forEach((listener) => listener())

function keep(next) {
  offer = next
  tell()
}

// the browser offers once, often before the page is ready
addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  keep(event)
})
addEventListener('appinstalled', () => keep(null))

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const is_installed = () =>
  Boolean(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone)

export function useInstall() {
  const current = useSyncExternalStore(subscribe, () => offer)
  const install = async () => {
    await current.prompt()
    keep(null)
  }
  return current ? install : null
}

export function start_offline_page() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
}
