import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'
import AppShell from '../../components/AppShell.jsx'
import Button from '../../components/Button.jsx'
import ConfirmButton from '../../components/ConfirmButton.jsx'
import Drawer from '../../components/Drawer.jsx'
import Facts from '../../components/Facts.jsx'
import Field from '../../components/Field.jsx'
import Notice from '../../components/Notice.jsx'
import { NoStock } from '../../components/Empty.jsx'
import PageHead from '../../components/PageHead.jsx'
import Segmented from '../../components/Segmented.jsx'
import SelectField from '../../components/SelectField.jsx'
import Table, { RowButton } from '../../components/Table.jsx'
import { payment_methods } from '../../data/options.js'
import { today } from '../../lib/dates.js'
import { full_date, millions, pkr, plural } from '../../lib/format.js'
import { download_csv } from '../../lib/csv.js'
import { useServerForm } from '../../lib/useServerForm.js'
import { amount_error, past_date_error, required, to_number } from '../../lib/validate.js'
import { all_sales, find, matches, sale_view, unsold } from '../../store/ledger.js'
import { useStore } from '../../store/Store.jsx'
import CustomerFields, {
  blank_customer,
  check_customer,
  clean_customer,
} from './CustomerFields.jsx'

function SaleForm({ car_id, on_close }) {
  const { data, change } = useStore()
  const cars = unsold(data).filter((item) => item.status !== 'In transit')
  const first = cars.find((item) => item.id === car_id)
  const form = useServerForm(
    {
      ...blank_customer,
      car: first?.id ?? '',
      price: first ? String(first.asking) : '',
      deposit: '',
      method: payment_methods[0],
      date: today,
      customer: '',
    },
    (values) => {
      const deposit = values.deposit ? to_number(values.deposit) : 0
      return {
        car: required(values.car, 'Choose a car'),
        price: amount_error(values.price),
        deposit: values.deposit
          ? (amount_error(values.deposit, { zero: true }) ??
            (deposit > to_number(values.price)
              ? 'The deposit cannot be more than the price'
              : undefined))
          : undefined,
        date:
          past_date_error(values.date, today) ??
          (find(data.stock, values.car)?.acquired > values.date
            ? 'This is before the car was bought'
            : undefined),
        customer: required(values.customer, 'Choose a customer'),
        ...(values.customer === 'new' ? check_customer(values) : {}),
      }
    },
    async (values) => {
      const { car, date, method, customer } = values
      await change(
        'POST',
        'sales/',
        {
          car,
          date,
          method,
          price: to_number(values.price),
          deposit: values.deposit ? to_number(values.deposit) : 0,
          ...(customer === 'new' ? { new_customer: clean_customer(values) } : { customer }),
        },
        ({ balance }) =>
          balance
            ? `Sale saved. ${millions(balance)} still to be paid`
            : 'Sale saved and fully paid',
      )
      on_close()
    },
  )
  const { values } = form
  const car = cars.find((item) => item.id === values.car)
  const price = to_number(values.price) || 0
  const deposit = to_number(values.deposit) || 0

  return (
    <Drawer title="Record a sale" on_close={on_close}>
      <form noValidate onSubmit={form.submit} className="space-y-6">
        {!cars.length && (
          <Notice tone="info">No car is ready to sell. Add one, or move it out of transit.</Notice>
        )}
        <SelectField
          label="Car"
          blank="Choose a car"
          options={cars.map((item) => [item.id, `${item.name}, ${item.code}`])}
          {...form.bind('car')}
          onChange={(event) => {
            const chosen = cars.find((item) => item.id === event.target.value)
            form.set('car', event.target.value)
            form.set('price', chosen ? String(chosen.asking) : '')
          }}
        />
        <SelectField
          label="Customer"
          blank="Choose a customer"
          options={[
            ...data.customers.map((item) => [item.id, item.name]),
            ['new', 'Add a new customer'],
          ]}
          {...form.bind('customer')}
        />
        {values.customer === 'new' && (
          <div className="settle border-accent border-l-2 pl-5">
            <CustomerFields form={form} />
          </div>
        )}
        <div className="grid grid-cols-2 gap-6">
          <Field
            label="Sale price, PKR"
            inputMode="decimal"
            maxLength={14}
            {...form.bind('price')}
          />
          <Field label="Sold on" type="date" max={today} {...form.bind('date')} />
          <Field
            label="Paid now, PKR"
            inputMode="decimal"
            maxLength={14}
            {...form.bind('deposit')}
          />
          <SelectField label="Paid by" options={payment_methods} {...form.bind('method')} />
        </div>
        {car && price > 0 && (
          <Facts
            items={[
              ['Cost of this car', pkr(car.landed)],
              [price < car.landed ? 'Loss' : 'Profit', pkr(Math.abs(price - car.landed))],
              ['Left to pay', pkr(Math.max(0, price - deposit))],
            ]}
          />
        )}
        <Notice>{form.failure?.message}</Notice>
        <Button type="submit" disabled={form.busy}>
          {form.busy ? 'Saving' : 'Save sale'}
        </Button>
      </form>
    </Drawer>
  )
}

export function SaleDetails({ id, on_close }) {
  const { data, change } = useStore()
  const found = find(data.sales, id)
  const sale = found && sale_view(data, found)
  const path = `sales/${id}/`
  const form = useServerForm(
    { amount: '', date: today, method: payment_methods[0] },
    (values) => ({
      amount:
        amount_error(values.amount) ??
        (to_number(values.amount) > sale.balance
          ? `Only ${pkr(sale.balance)} is left to pay`
          : undefined),
      date:
        past_date_error(values.date, today) ??
        (values.date < sale.date ? 'This is before the sale' : undefined),
    }),
    async (values) => {
      const amount = to_number(values.amount)
      const body = { amount, date: values.date, method: values.method }
      await change('POST', `${path}payments/`, body, `Payment of ${pkr(amount)} saved`)
      form.set('amount', '')
    },
  )
  if (!sale) return null

  const remove_payment = (payment) =>
    form.run(() => change('DELETE', `${path}payments/${payment.id}/`, undefined, 'Payment removed'))
  const cancel = () =>
    form.run(async () => {
      await change('DELETE', path, undefined, 'Sale cancelled. The car is back in stock')
      on_close()
    })

  return (
    <Drawer
      title={sale.name}
      note={`Sale ${sale.code} to ${sale.buyer}, ${full_date(sale.date)}`}
      on_close={on_close}
    >
      <div className="space-y-8">
        <div>
          <p className="figures text-3xl font-medium">
            {sale.balance ? pkr(sale.balance) : 'Fully paid'}
          </p>
          {sale.balance > 0 && (
            <p className="text-muted mt-1 text-sm">left to pay of {pkr(sale.price)}</p>
          )}
          <div className="bg-sunken mt-4 h-2">
            <span
              className="bg-accent ease-glide block h-full transition-[width] duration-700"
              style={{ width: `${(sale.paid / sale.price) * 100}%` }}
            />
          </div>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Payments</h3>
          <ul className="divide-line border-line mt-2 divide-y border-y text-sm">
            {sale.payments.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 py-1">
                <span className="text-muted">
                  {full_date(item.date)}, {item.method.toLowerCase()}
                </span>
                <span className="flex items-center">
                  <span className="figures">{pkr(item.amount)}</span>
                  <ConfirmButton confirm="Confirm" on_confirm={() => remove_payment(item)}>
                    Remove
                  </ConfirmButton>
                </span>
              </li>
            ))}
            {!sale.payments.length && <li className="text-muted py-2.5">No payment yet</li>}
          </ul>
        </div>
        {sale.balance > 0 && (
          <form noValidate onSubmit={form.submit} className="space-y-5">
            <h3 className="text-sm font-semibold">Add a payment</h3>
            <Field
              label="Amount in PKR"
              inputMode="decimal"
              maxLength={14}
              {...form.bind('amount')}
              trailing={
                <button
                  type="button"
                  onClick={() => form.set('amount', String(sale.balance))}
                  className="text-accent-ink text-xs font-semibold hover:underline"
                >
                  Full balance
                </button>
              }
            />
            <div className="grid grid-cols-2 gap-6">
              <Field label="Paid on" type="date" max={today} {...form.bind('date')} />
              <SelectField label="Paid by" options={payment_methods} {...form.bind('method')} />
            </div>
            <Button type="submit" disabled={form.busy}>
              {form.busy ? 'Saving' : 'Save payment'}
            </Button>
          </form>
        )}
        <Facts
          items={[
            ['Sale price', pkr(sale.price)],
            ['Cost of the car', pkr(sale.cost)],
            ['Showroom expenses on it', pkr(sale.linked)],
            [sale.profit < 0 ? 'Loss' : 'Profit', pkr(Math.abs(sale.profit))],
          ]}
        />
        <Notice>{form.failure?.message}</Notice>
        <div>
          <p className="text-muted mb-2 text-sm">
            Recorded by mistake? Cancelling deletes its payments and returns the car to stock.
          </p>
          <ConfirmButton confirm="Click again to cancel the sale" on_confirm={cancel}>
            Cancel this sale
          </ConfirmButton>
        </div>
      </div>
    </Drawer>
  )
}

export default function SalesPage() {
  const { data } = useStore()
  const [params, set_params] = useSearchParams()
  const [search, set_search] = useState('')
  const [show, set_show] = useState('all')
  const [open, set_open] = useState(null)
  const sales = all_sales(data)
  const owing = sales.filter((item) => item.balance > 0)
  const rows = sales
    .filter((item) => show === 'all' || item.balance > 0 === (show === 'owing'))
    .filter((item) => matches(search, item.name, item.buyer, item.code))

  const download = () =>
    download_csv(
      'sales',
      [
        'Sale ID',
        'Date',
        'Car',
        'Customer',
        'Price (PKR)',
        'Paid (PKR)',
        'Balance (PKR)',
        'Cost (PKR)',
        'Profit (PKR)',
      ],
      rows.map((item) => [
        item.code,
        item.date,
        item.name,
        item.buyer,
        item.price,
        item.paid,
        item.balance,
        item.cost,
        item.profit,
      ]),
    )

  if (!data.stock.length)
    return (
      <AppShell role="dealer">
        <PageHead title="Sales" />
        <NoStock />
      </AppShell>
    )

  return (
    <AppShell role="dealer" search={search} on_search={set_search}>
      <PageHead
        title="Sales"
        note={
          owing.length
            ? `${plural(owing.length, 'customer still owes', 'sales still have')} ${owing.length === 1 ? 'you money' : 'money to be paid'}`
            : sales.length
              ? 'Every sale is fully paid'
              : undefined
        }
      >
        <Button variant="outline" onClick={download} disabled={!rows.length}>
          <Download className="size-4" /> Download CSV
        </Button>
        <Button onClick={() => set_params({ new: 1 })}>
          <Plus className="size-4" /> Record sale
        </Button>
      </PageHead>

      <Segmented
        className="mb-6 w-fit"
        label="Show"
        value={show}
        on_change={set_show}
        options={[
          ['all', 'All sales'],
          ['owing', 'Money owed'],
          ['paid', 'Fully paid'],
        ]}
      />
      <Table
        label="Sales"
        min="min-w-[860px]"
        count={rows.length}
        empty={
          sales.length
            ? 'No sales match. Change the filter or your search.'
            : 'No sales yet. Record your first one.'
        }
        heads={['Date', 'Car', 'Customer', 'Paid so far', 'Balance>', 'Price>', 'Profit>']}
      >
        {rows.map((item, i) => {
          const share = Math.round((item.paid / item.price) * 100)
          return (
            <tr key={item.id}>
              <td className="figures text-muted">{full_date(item.date)}</td>
              <td>
                <RowButton onClick={() => set_open(item.id)}>{item.name}</RowButton>
              </td>
              <td className="text-muted">{item.buyer}</td>
              <td>
                <span className="flex items-center gap-3">
                  <span className="bg-sunken h-1.5 w-24">
                    <span
                      className="bg-accent extend block h-full"
                      style={{ width: `${share}%`, animationDelay: `${i * 90}ms` }}
                    />
                  </span>
                  <span className="figures text-muted text-xs">{share}%</span>
                </span>
              </td>
              <td className="figures text-right">{item.balance ? millions(item.balance) : ''}</td>
              <td className="figures text-right">{millions(item.price)}</td>
              <td
                className={`figures text-right ${item.profit < 0 ? 'text-loss' : 'text-accent-ink'}`}
              >
                {millions(item.profit)}
              </td>
            </tr>
          )
        })}
      </Table>
      <p className="text-muted mt-3 text-sm">
        Profit is the sale price minus the car’s cost and any showroom expenses recorded against it.
      </p>

      {open && <SaleDetails id={open} on_close={() => set_open(null)} />}
      {params.has('new') && (
        <SaleForm
          key={params.get('car')}
          car_id={params.get('car')}
          on_close={() => set_params({}, { replace: true })}
        />
      )}
    </AppShell>
  )
}
