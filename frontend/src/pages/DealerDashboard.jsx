import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../components/AppShell.jsx'
import { NoStock } from '../components/Empty.jsx'
import Figures from '../components/Figures.jsx'
import ScrollArea from '../components/ScrollArea.jsx'
import PageHead from '../components/PageHead.jsx'
import Panel from '../components/Panel.jsx'
import LandedSteps from '../charts/LandedSteps.jsx'
import StockAge from '../charts/StockAge.jsx'
import { month_name, today } from '../lib/dates.js'
import { millions, plural, short_date } from '../lib/format.js'
import { all_sales, matches, total, unsold } from '../store/ledger.js'
import { useStore } from '../store/Store.jsx'

const this_month = today.slice(0, 7)

export default function DealerDashboard() {
  const [selected, set_selected] = useState(null)
  const [search, set_search] = useState('')
  const { data } = useStore()
  const cars = unsold(data)
  const car = cars.find((item) => item.id === selected) ?? cars[0]
  const sales = all_sales(data)
  const sold = sales.filter((item) => item.date.startsWith(this_month))
  const owing = sales.filter((item) => item.balance > 0)
  const slow = cars.filter((item) => item.days > 60)
  const rows = sold.filter((item) => matches(search, item.name, item.buyer, item.code))
  const figures = [
    {
      label: 'Stock at cost',
      value: total(cars, (item) => item.landed),
      format: millions,
      note: `${plural(cars.length, 'car')}, ${cars.filter((item) => item.imported).length} imported`,
    },
    {
      label: `Sold in ${month_name(this_month)}`,
      value: total(sold, (item) => item.price),
      format: millions,
      note: plural(sold.length, 'car'),
    },
    {
      label: 'Owed to you',
      value: total(owing, (item) => item.balance),
      format: millions,
      note: plural(owing.length, 'sale'),
    },
    {
      label: 'Over 60 days',
      value: slow.length,
      format: Math.round,
      note: slow.length === 1 ? 'car still unsold' : 'cars still unsold',
      late: slow.length > 0,
    },
  ]

  if (!data.stock.length)
    return (
      <AppShell role="dealer">
        <PageHead title="Welcome to apexfleet.ai" />
        <NoStock />
      </AppShell>
    )

  return (
    <AppShell role="dealer" search={search} on_search={set_search}>
      <PageHead title={`Showroom in ${month_name(this_month)}`}>
        <Link
          to="/dealer/sales?new=1"
          className="bg-button text-button-ink hover:bg-button-hover rounded px-4 py-2.5 text-sm font-semibold transition-colors duration-300"
        >
          Record sale
        </Link>
      </PageHead>
      <Figures items={figures} />

      <div className="mt-12 grid gap-x-10 gap-y-12 xl:grid-cols-3">
        <Panel
          title="Days in stock against expected profit"
          note="Filled is imported, outlined is local. Choose a car to see its costs."
          className="xl:col-span-2"
        >
          <StockAge items={cars} selected={car?.id} on_select={set_selected} />
        </Panel>
        {car && (
          <Panel
            title={car.name}
            note={`${car.imported ? 'Purchase price to landed cost' : 'Purchase price to total cost'}, PKR`}
          >
            <LandedSteps car={car} />
          </Panel>
        )}
      </div>

      <Panel title={`${month_name(this_month)} sales`} className="mt-12">
        <ScrollArea label="Sales this month" className="border-line border-b">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left">
              <tr className="*:border-line *:border-b *:pr-4 *:pb-3 *:font-normal">
                <th className="label">Date</th>
                <th className="label">Car</th>
                <th className="label">Customer</th>
                <th className="label w-56">Paid so far</th>
                <th className="label text-right">Sale price</th>
              </tr>
            </thead>
            <tbody className="divide-line divide-y">
              {rows.map((row, i) => {
                const share = Math.round((row.paid / row.price) * 100)
                return (
                  <tr
                    key={row.id}
                    className="hover:bg-accent-soft/50 transition-colors duration-300 *:py-3.5 *:pr-4"
                  >
                    <td className="figures text-muted">{short_date(row.date)}</td>
                    <td className="font-medium">{row.name}</td>
                    <td className="text-muted">{row.buyer}</td>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="bg-sunken h-1.5 w-28">
                          <span
                            className="bg-accent extend block h-full"
                            style={{ width: `${share}%`, animationDelay: `${i * 160}ms` }}
                          />
                        </span>
                        <span className="figures text-muted text-xs">{share}%</span>
                      </div>
                    </td>
                    <td className="figures text-right">{millions(row.price)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="text-muted py-8 text-sm">
              {sold.length
                ? 'No sale matches. Try a customer name.'
                : `No sales in ${month_name(this_month)} yet.`}
            </p>
          )}
        </ScrollArea>
      </Panel>
    </AppShell>
  )
}
