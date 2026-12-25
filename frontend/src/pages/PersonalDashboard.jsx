import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../components/AppShell.jsx'
import Figures from '../components/Figures.jsx'
import ScrollArea from '../components/ScrollArea.jsx'
import PageHead from '../components/PageHead.jsx'
import Panel from '../components/Panel.jsx'
import CarFilter from '../components/CarFilter.jsx'
import { NoCars } from '../components/Empty.jsx'
import ExpenseTimeline from '../charts/ExpenseTimeline.jsx'
import RunningTotal from '../charts/RunningTotal.jsx'
import { expense_categories } from '../data/options.js'
import { add_days, add_months, month_name, today } from '../lib/dates.js'
import { pkr, plural, short_date } from '../lib/format.js'
import { by_date, car_name, matches, open_reminders, total } from '../store/ledger.js'
import { useStore } from '../store/Store.jsx'

const this_month = today.slice(0, 7)
const last_month = add_months(`${this_month}-01`, -1).slice(0, 7)
const day = Number(today.slice(8))
const last_days = Number(add_days(`${this_month}-01`, -1).slice(8))

export default function PersonalDashboard() {
  const [car, set_car] = useState('')
  const [search, set_search] = useState('')
  const { data } = useStore()
  const active = data.cars.filter((item) => !item.archived)
  const names = Object.fromEntries(data.cars.map((item) => [item.id, car_name(item)]))
  const reminders = open_reminders(data)
  const late = reminders.filter((item) => item.late).length

  // totals
  const in_month = (month) => data.expenses.filter((item) => item.date.startsWith(month))
  const running = (month, days) =>
    Array.from({ length: days }, (_, i) =>
      total(in_month(month).filter((item) => Number(item.date.slice(8)) <= i + 1)),
    )
  const current = running(this_month, day)
  const previous = running(last_month, last_days)
  const spent = current[day - 1]
  const difference = previous[Math.min(day, last_days) - 1] - spent
  const fuel = in_month(this_month).filter((item) => item.category === 'Fuel')
  const upkeep = in_month(this_month).filter((item) =>
    ['Service', 'Repair'].includes(item.category),
  )
  const figures = [
    {
      label: `Spent in ${month_name(this_month)}`,
      value: spent,
      format: pkr,
      note: !previous.at(-1)
        ? `Nothing recorded in ${month_name(last_month)}`
        : `${pkr(Math.abs(difference))} ${difference >= 0 ? 'less' : 'more'} than by ${day} ${month_name(last_month)}`,
    },
    { label: 'Fuel', value: total(fuel), format: pkr, note: plural(fuel.length, 'fill-up') },
    {
      label: 'Service and repair',
      value: total(upkeep),
      format: pkr,
      note: plural(upkeep.length, 'job'),
    },
    {
      label: 'Reminders',
      value: reminders.length,
      format: Math.round,
      note: late ? `${late} overdue` : 'None overdue',
      late: late > 0,
    },
  ]

  const from = `${last_month}-01`
  const recent = by_date(data.expenses.filter((item) => item.date >= from))
  const rows = recent
    .filter((item) => !car || item.car === car)
    .filter((item) => matches(search, item.note, item.category, names[item.car]))

  if (!data.cars.length)
    return (
      <AppShell role="personal">
        <PageHead title="Welcome to apexfleet.ai" />
        <NoCars />
      </AppShell>
    )

  return (
    <AppShell role="personal" search={search} on_search={set_search}>
      <PageHead title={`Your ${plural(active.length, 'car')} this month`}>
        <Link
          to="/personal/expenses?new=1"
          className="bg-button text-button-ink hover:bg-button-hover rounded px-4 py-2.5 text-sm font-semibold transition-colors duration-300"
        >
          Log expense
        </Link>
      </PageHead>
      <Figures items={figures} />

      <div className="mt-12 grid gap-x-10 gap-y-12 xl:grid-cols-3">
        <Panel
          title={`${month_name(this_month)} against ${month_name(last_month)}`}
          note="Running total, day by day"
          className="xl:col-span-2"
        >
          <RunningTotal
            current={current}
            previous={previous}
            current_name={month_name(this_month)}
            previous_name={month_name(last_month)}
          />
        </Panel>

        <Panel title="Coming up">
          <ul className="divide-line border-line divide-y border-b">
            {reminders.length === 0 && (
              <li className="text-muted py-4 text-sm">No reminders set.</li>
            )}
            {reminders.slice(0, 3).map((item) => (
              <li key={item.id} className="grid grid-cols-[4rem_1fr] gap-4 py-4 first:pt-0">
                <span className={`figures text-sm ${item.late ? 'text-loss' : 'text-accent-ink'}`}>
                  {item.date ? short_date(item.date) : `${Math.round(item.mileage / 1000)}k km`}
                </span>
                <div>
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="text-muted mt-0.5 text-sm">{names[item.car]}</p>
                  <p className={`mt-0.5 text-sm ${item.late ? 'text-loss' : 'text-muted'}`}>
                    {item.note}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel
        title={`Every expense since 1 ${month_name(last_month)}`}
        note={`A bigger circle is a bigger bill.${data.cars[1] ? ` Filled is the ${data.cars[0].model}, outlined is the ${data.cars[1].model}.` : ''}`}
        className="mt-12"
        action={<CarFilter cars={active} value={car} on_change={set_car} />}
      >
        <ExpenseTimeline
          items={by_date(recent).reverse()}
          categories={expense_categories}
          names={names}
          from={add_days(from, -2)}
          to={add_days(today, 3)}
          car={car}
        />

        <ScrollArea label="Recent expenses" className="border-line mt-8 max-h-[340px] border-y">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="bg-canvas sticky top-0 text-left">
              <tr className="*:border-line *:border-b *:py-3 *:pr-4 *:font-normal">
                <th className="label">Date</th>
                <th className="label">Expense</th>
                <th className="label">Category</th>
                <th className="label">Car</th>
                <th className="label text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-line divide-y">
              {rows.map((row) => (
                <tr
                  key={row.id}
                  className="hover:bg-accent-soft/50 transition-colors duration-300 *:py-3 *:pr-4"
                >
                  <td className="figures text-muted">{short_date(row.date)}</td>
                  <td className="font-medium">{row.note}</td>
                  <td className="text-muted">{row.category}</td>
                  <td className="text-muted">{names[row.car]}</td>
                  <td className="figures text-right">{pkr(row.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="text-muted py-8 text-sm">
              {search || car
                ? 'No expense matches. Try a category, such as fuel.'
                : 'No expenses yet. Log your last fill-up to start.'}
            </p>
          )}
        </ScrollArea>
      </Panel>
    </AppShell>
  )
}
