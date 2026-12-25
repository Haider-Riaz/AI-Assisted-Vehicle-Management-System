import { useState } from 'react'
import { Download, Plus } from 'lucide-react'
import AppShell from '../../components/AppShell.jsx'
import Button from '../../components/Button.jsx'
import ConfirmButton from '../../components/ConfirmButton.jsx'
import Drawer from '../../components/Drawer.jsx'
import Field from '../../components/Field.jsx'
import Notice from '../../components/Notice.jsx'
import PageHead from '../../components/PageHead.jsx'
import Panel from '../../components/Panel.jsx'
import SelectField from '../../components/SelectField.jsx'
import Table, { RowButton } from '../../components/Table.jsx'
import Shares from '../../charts/Shares.jsx'
import { showroom_categories } from '../../data/options.js'
import { month_name, today } from '../../lib/dates.js'
import { full_date, pkr, plural } from '../../lib/format.js'
import { download_csv } from '../../lib/csv.js'
import { useServerForm } from '../../lib/useServerForm.js'
import { amount_error, past_date_error, required, to_number } from '../../lib/validate.js'
import { all_stock, by_date, find, matches, stock_view, total } from '../../store/ledger.js'
import { useStore } from '../../store/Store.jsx'

function BillForm({ bill, on_close }) {
  const { data, change } = useStore()
  const path = bill && `expenses/${bill.id}/`
  const form = useServerForm(
    bill
      ? { ...bill, amount: String(bill.amount), car: bill.car ?? '' }
      : { category: 'Repairs', amount: '', date: today, note: '', car: '', paid: true },
    (values) => ({
      note: required(values.note, 'Say what it was for'),
      amount: amount_error(values.amount),
      date: past_date_error(values.date, today),
    }),
    async ({ note, category, date, paid, ...values }) => {
      const amount = to_number(values.amount)
      await change(
        bill ? 'PATCH' : 'POST',
        path ?? 'expenses/',
        { note, category, date, paid, amount, car: values.car || null },
        bill ? 'Expense updated' : 'Expense saved',
      )
      on_close()
    },
  )
  const remove = () =>
    form.run(async () => {
      await change('DELETE', path, undefined, 'Expense deleted')
      on_close()
    })

  return (
    <Drawer title={bill ? 'Edit expense' : 'Log a showroom expense'} on_close={on_close}>
      <form noValidate onSubmit={form.submit} className="space-y-6">
        <Field label="What was it for?" maxLength={120} {...form.bind('note')} />
        <div className="grid grid-cols-2 gap-6">
          <SelectField label="Category" options={showroom_categories} {...form.bind('category')} />
          <Field label="Date" type="date" max={today} {...form.bind('date')} />
        </div>
        <Field label="Amount in PKR" inputMode="decimal" maxLength={14} {...form.bind('amount')} />
        <SelectField
          label="For a car? (optional)"
          blank="General showroom expense"
          options={all_stock(data).map((car) => [car.id, `${car.name}, ${car.code}`])}
          {...form.bind('car')}
        />
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={form.values.paid}
            onChange={(event) => form.set('paid', event.target.checked)}
            className="accent-accent size-4"
          />
          Already paid
        </label>
        <Notice>{form.failure?.message}</Notice>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Button type="submit" disabled={form.busy}>
            {form.busy ? 'Saving' : 'Save expense'}
          </Button>
          {bill && (
            <ConfirmButton confirm="Click again to delete" on_confirm={remove}>
              Delete
            </ConfirmButton>
          )}
        </div>
      </form>
    </Drawer>
  )
}

export default function BillsPage() {
  const { data, attempt } = useStore()
  const [search, set_search] = useState('')
  const [month, set_month] = useState(today.slice(0, 7))
  const [editing, set_editing] = useState(null)
  const months = [
    ...new Set([today.slice(0, 7), ...data.bills.map((item) => item.date.slice(0, 7))]),
  ]
    .sort()
    .reverse()
  const in_month = data.bills.filter((item) => item.date.startsWith(month))
  const name_of = (id) => (id ? stock_view(find(data.stock, id)).name : '')
  const rows = by_date(in_month).filter((item) =>
    matches(search, item.note, item.category, name_of(item.car)),
  )
  const unpaid = data.bills.filter((item) => !item.paid)
  const for_cars = total(in_month.filter((item) => item.car))

  const download = () =>
    download_csv(
      `showroom-expenses-${month || 'all'}`,
      ['Date', 'Category', 'Description', 'Car', 'Amount (PKR)', 'Paid'],
      rows.map((item) => [
        item.date,
        item.category,
        item.note,
        name_of(item.car),
        item.amount,
        item.paid ? 'Yes' : 'No',
      ]),
    )

  return (
    <AppShell role="dealer" search={search} on_search={set_search} search_label="Find an expense">
      <PageHead
        title="Showroom expenses"
        note={
          unpaid.length
            ? `${plural(unpaid.length, 'bill')} unpaid, ${pkr(total(unpaid))}`
            : data.bills.length
              ? 'Every bill is paid'
              : undefined
        }
      >
        <Button variant="outline" onClick={download} disabled={!rows.length}>
          <Download className="size-4" /> Download CSV
        </Button>
        <Button onClick={() => set_editing('new')}>
          <Plus className="size-4" /> Log expense
        </Button>
      </PageHead>

      <div className="grid gap-x-10 gap-y-12 xl:grid-cols-[1fr_20rem]">
        <Panel
          title={month ? `${month_name(month)} ${month.slice(0, 4)}` : 'All months'}
          note={`${plural(rows.length, 'expense')}, ${pkr(total(rows))}`}
          action={
            <div className="w-44">
              <SelectField
                label="Month"
                blank="All months"
                value={month}
                onChange={(event) => set_month(event.target.value)}
                options={months.map((key) => [key, `${month_name(key)} ${key.slice(0, 4)}`])}
              />
            </div>
          }
        >
          <Table
            label="Showroom expenses"
            count={rows.length}
            empty="No expenses match. Choose another month or log one."
            heads={['Date', 'Expense', 'Category', 'Payment', 'Amount>']}
          >
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="figures text-muted">{full_date(row.date)}</td>
                <td>
                  <RowButton onClick={() => set_editing(row)}>{row.note}</RowButton>
                  {row.car && <span className="text-muted block text-xs">{name_of(row.car)}</span>}
                </td>
                <td className="text-muted">{row.category}</td>
                <td>
                  {row.paid ? (
                    <span className="text-muted">Paid</span>
                  ) : (
                    <button
                      type="button"
                      className="text-loss font-semibold underline-offset-4 hover:underline"
                      onClick={() =>
                        attempt('PATCH', `expenses/${row.id}/`, { paid: true }, 'Marked as paid', [
                          'PATCH',
                          `expenses/${row.id}/`,
                          { paid: false },
                          'Undone',
                        ])
                      }
                    >
                      Mark as paid
                    </button>
                  )}
                </td>
                <td className="figures text-right">{pkr(row.amount)}</td>
              </tr>
            ))}
          </Table>
        </Panel>
        <Panel
          title="By category"
          note={for_cars ? `${pkr(for_cars)} was for specific cars` : undefined}
        >
          <Shares
            key={month}
            format={pkr}
            items={showroom_categories.map((name) => [
              name,
              total(in_month.filter((item) => item.category === name)),
            ])}
          />
        </Panel>
      </div>

      {editing && (
        <BillForm bill={editing === 'new' ? null : editing} on_close={() => set_editing(null)} />
      )}
    </AppShell>
  )
}
