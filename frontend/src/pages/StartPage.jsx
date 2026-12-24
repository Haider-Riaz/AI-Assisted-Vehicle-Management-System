import { useEffect, useState } from 'react'

const messages = {
  checking: 'Checking the server…',
  ready: 'The server and database are running.',
  failed: 'The server does not answer. Start it, then refresh this page.',
}

// first page, until the login page is added
export default function StartPage() {
  const [status, set_status] = useState('checking')

  useEffect(() => {
    let is_open = true
    const show = (next) => is_open && set_status(next)
    fetch('/api/health/')
      .then((reply) => show(reply.ok ? 'ready' : 'failed'))
      .catch(() => show('failed'))
    return () => {
      is_open = false
    }
  }, [])

  return (
    <main className="flex min-h-full flex-col justify-center gap-4 px-6 py-16 sm:px-16">
      <h1 className="display text-5xl sm:text-7xl">apexfleet.ai</h1>
      <p className="text-muted max-w-md">
        Vehicle costs, reminders and showroom records in one place.
      </p>
      <p role="status" className={status === 'failed' ? 'text-loss' : 'text-accent-ink'}>
        {messages[status]}
      </p>
    </main>
  )
}
