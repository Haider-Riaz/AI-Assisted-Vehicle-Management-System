import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell } from 'lucide-react'
import Button from './Button.jsx'
import Drawer from './Drawer.jsx'
import { plural } from '../lib/format.js'
import { useStore } from '../store/Store.jsx'

const email_notes = {
  sent: 'We emailed you about this.',
  waiting: 'An email is on its way.',
  retrying: 'The email did not go through. We will try again.',
  failed: 'The email could not be sent. This notice is your reminder.',
}

export default function AlertBell() {
  const { data, attempt } = useStore()
  const navigate = useNavigate()
  const [open, set_open] = useState(false)
  const { alerts } = data
  const late = alerts.some((alert) => alert.stage === 'late')

  function clear() {
    set_open(false)
    attempt('POST', 'alerts/seen/', undefined, 'Alerts cleared')
  }

  return (
    <>
      <button
        type="button"
        onClick={() => set_open(true)}
        aria-label={alerts.length ? plural(alerts.length, 'new alert') : 'No new alerts'}
        className="border-line hover:border-accent hover:bg-accent-soft relative grid size-9 place-items-center rounded border transition-colors duration-300"
      >
        <Bell className="size-4" strokeWidth={1.75} />
        {alerts.length > 0 && (
          <span
            className={`figures text-canvas absolute -top-1.5 -right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[11px] font-semibold ${late ? 'bg-loss' : 'bg-accent-ink'}`}
          >
            {alerts.length}
          </span>
        )}
      </button>

      {open && (
        <Drawer title="Alerts" on_close={() => set_open(false)}>
          {alerts.length === 0 && (
            <p className="text-muted text-sm leading-relaxed">
              Nothing new. A notice appears here when a reminder is close or overdue.
            </p>
          )}
          <ul className="divide-line border-line divide-y border-b">
            {alerts.map((alert) => (
              <li key={alert.id} className="py-4 first:pt-0">
                <p className="font-semibold">{alert.title}</p>
                <p className="mt-0.5 text-sm">
                  {alert.car},{' '}
                  <span
                    className={
                      alert.stage === 'late'
                        ? 'text-loss font-semibold'
                        : 'text-accent-ink font-semibold'
                    }
                  >
                    {alert.text}
                  </span>
                </p>
                {email_notes[alert.email_state] && (
                  <p className="text-muted mt-1 text-xs">{email_notes[alert.email_state]}</p>
                )}
              </li>
            ))}
          </ul>
          {alerts.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                onClick={() => {
                  set_open(false)
                  navigate('/personal/reminders')
                }}
              >
                Open reminders
              </Button>
              <Button variant="outline" onClick={clear}>
                Clear alerts
              </Button>
            </div>
          )}
        </Drawer>
      )}
    </>
  )
}
