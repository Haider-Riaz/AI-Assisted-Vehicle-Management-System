import { cost_labels } from '../data/options.js'
import { days_between, today } from '../lib/dates.js'
import { full_date, number, plural } from '../lib/format.js'

export const total = (items, pick = (item) => item.amount) =>
  items.reduce((sum, item) => sum + pick(item), 0)

export const find = (items, id) => items.find((item) => item.id === id)
export const by_date = (items) => [...items].sort((a, b) => b.date.localeCompare(a.date))
export const matches = (search, ...parts) =>
  parts.join(' ').toLowerCase().includes(search.trim().toLowerCase())

export const car_name = (car) => (car ? `${car.make} ${car.model}` : '')

// reminders
export function reminder_state(reminder, car) {
  const days = reminder.date ? days_between(today, reminder.date) : null
  const km = reminder.mileage && car ? reminder.mileage - car.mileage : null
  const late = (days !== null && days < 0) || (km !== null && km < 0)
  const soon =
    !late && ((days !== null && days <= reminder.lead_days) || (km !== null && km <= 500))
  const parts = []
  if (days !== null)
    parts.push(
      days < 0
        ? `${plural(-days, 'day')} overdue`
        : days === 0
          ? 'due today'
          : `in ${plural(days, 'day')}`,
    )
  if (km !== null) parts.push(km < 0 ? `${number(-km)} km overdue` : `${number(km)} km left`)
  return { days, km, late, soon, note: parts.join(', or ') }
}

export const open_reminders = (data) =>
  data.reminders
    .filter((item) => !item.done_on && !find(data.cars, item.car)?.archived)
    .map((item) => ({ ...item, ...reminder_state(item, find(data.cars, item.car)) }))
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'))

// stock, with the figures of the server
export const stock_view = (item) => ({
  ...item,
  name: `${item.make} ${item.model} ${item.year}`,
  parts: Object.entries(cost_labels)
    .filter(([key]) => item.costs[key])
    .map(([key, label]) => ({ key, label, amount: item.costs[key] })),
  days: days_between(item.acquired, today),
})

export const all_stock = (data) => data.stock.map(stock_view)
export const unsold = (data) => all_stock(data).filter((item) => item.status !== 'Sold')

export const sale_view = (data, item) => ({
  ...item,
  name: stock_view(find(data.stock, item.car)).name,
  buyer: find(data.customers, item.customer).name,
})

export const all_sales = (data) => data.sales.map((item) => sale_view(data, item))

export const due_text = (reminder) =>
  [reminder.date && full_date(reminder.date), reminder.mileage && `${number(reminder.mileage)} km`]
    .filter(Boolean)
    .join(' or ')
