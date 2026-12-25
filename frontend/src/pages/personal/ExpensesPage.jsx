import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'
import AppShell from '../../components/AppShell.jsx'
import Button from '../../components/Button.jsx'
import { NoCars } from '../../components/Empty.jsx'
import FileLink from '../../components/FileLink.jsx'
import PageHead from '../../components/PageHead.jsx'
import Panel from '../../components/Panel.jsx'
import Segmented from '../../components/Segmented.jsx'
import SelectField from '../../components/SelectField.jsx'
import Table, { RowButton } from '../../components/Table.jsx'
import Shares from '../../charts/Shares.jsx'
import YearBars from '../../charts/YearBars.jsx'
import { expense_categories } from '../../data/options.js'
import { month_name, today } from '../../lib/dates.js'
import { full_date, pkr, plural } from '../../lib/format.js'
import { download_csv } from '../../lib/csv.js'
import { by_date, car_name, find, matches, total } from '../../store/ledger.js'
import { useStore } from '../../store/Store.jsx'
import ExpenseForm from './ExpenseForm.jsx'

export default function ExpensesPage() {
  const { data } = useStore()
  const [params, set_params] = useSearchParams()
  const [search, set_search] = useState('')
  const [car, set_car] = useState('')
  const [category, set_category] = useState('')
  const [year, set_year] = useState(today.slice(0, 4))
  const [month, set_month] = useState(today.slice(0, 7))
  const [editing, set_editing] = useState(params.has('new') ? 'new' : null)

  const name_of = (id) => car_name(find(data.cars, id))
  const years = [
    ...new Set([today.slice(0, 4), ...data.totals.map((item) => item.month.slice(0, 4))]),
  ].sort()
  const in_year = data.totals.filter(
    (item) => (!car || item.car === car) && item.month.startsWith(year),
  )
  const rows = by_date(data.expenses)
    .filter((item) => (!car || item.car === car) && item.date.startsWith(month || year))
    .filter((item) => !category || item.category === category)
    .filter((item) => matches(search, item.note, item.category, name_of(item.car)))
  const period = month ? `${month_name(month)} ${year}` : year

  const close = () => {
    set_editing(null)
    set_params({}, { replace: true })
  }

  const download = () =>
    download_csv(
      `expenses-${month || year}`,
      ['Date', 'Car', 'Category', 'Description', 'Amount (PKR)', 'Receipt'],
      rows.map((item) => [
        item.date,
        name_of(item.car),
        item.category,
        item.note,
        item.amount,
        item.receipt ? item.receipt.name : '',
      ]),
    )

  if (!data.cars.length)
    return (
      <AppShell role="personal">
        <PageHead title="Expenses" />
        <NoCars />
      </AppShell>
    )

  return (
    <AppShell role="personal" search={search} on_search={set_search}>
      <PageHead title="Expenses" note={`${pkr(total(in_year))} spent in ${year}`}>
        <Button variant="outline" onClick={download} disabled={!rows.length}>
          <Download className="size-4" /> Download CSV
        </Button>
        <Button onClick={() => set_editing('new')}>
          <Plus className="size-4" /> Log expense
        </Button>
      </PageHead>

      <div className="grid gap-x-10 gap-y-12 xl:grid-cols-3">
        <Panel
          title="Month by month"
          note="Choose a month to see only its expenses. Choose it again for the whole year."
          className="xl:col-span-2"
          action={
            <Segmented
              label="Year"
              value={year}
              on_change={(value) => {
                set_year(value)
                set_month('')
              }}
              options={years.map((value) => [value, value])}
            />
          }
        >
          <YearBars
            key={`${year}${car}`}
            year={year}
            items={in_year}
            categories={expense_categories}
            selected={month}
            on_select={set_month}
          />
        </Panel>
        <Panel title={`Where it went in ${period}`}>
          <Shares
            key={`${period}${car}`}
            format={pkr}
            items={expense_categories.map((name) => [
              name,
              total(
                in_year.filter((item) => item.month.startsWith(month) && item.category === name),
              ),
            ])}
          />
        </Panel>
      </div>

      <Panel
        title={`Expenses in ${period}`}
        note={`${plural(rows.length, 'expense')}, ${pkr(total(rows))}`}
        className="mt-12"
        action={
          <div className="grid w-full grid-cols-2 gap-6 sm:w-80">
            <SelectField
              label="Car"
              blank="All cars"
              value={car}
              onChange={(event) => set_car(event.target.value)}
              options={data.cars.map((item) => [item.id, car_name(item)])}
            />
            <SelectField
              label="Category"
              blank="All categories"
              value={category}
              onChange={(event) => set_category(event.target.value)}
              options={expense_categories}
            />
          </div>
        }
      >
        <Table
          label="Expenses"
          tall
          count={rows.length}
          empty="No expenses match. Change the month or filters, or log a new one."
          heads={['Date', 'Expense', 'Category', 'Car', 'Receipt', 'Amount>']}
        >
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="figures text-muted">{full_date(row.date)}</td>
              <td>
                <RowButton onClick={() => set_editing(row)}>{row.note}</RowButton>
              </td>
              <td className="text-muted">{row.category}</td>
              <td className="text-muted">{name_of(row.car)}</td>
              <td>
                {row.receipt && (
                  <FileLink value={row.receipt} label={`View receipt for ${row.note}`}>
                    View
                  </FileLink>
                )}
              </td>
              <td className="figures text-right">{pkr(row.amount)}</td>
            </tr>
          ))}
        </Table>
      </Panel>

      {editing && <ExpenseForm expense={editing === 'new' ? null : editing} on_close={close} />}
    </AppShell>
  )
}
