const day_ms = 86400000

// same day as the server
export const find_today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date())

export const today = find_today()

export const iso = (time) => new Date(time).toISOString().slice(0, 10)

export const days_between = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / day_ms)

export const add_days = (date, days) => iso(Date.parse(date) + days * day_ms)

export function add_months(date, months) {
  const [year, month, day] = date.split('-').map(Number)
  const last = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate()
  return iso(Date.UTC(year, month - 1 + months, Math.min(day, last)))
}

export const month_name = (month, style = 'long') =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString('en-GB', { month: style })
