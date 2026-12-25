import { useState } from 'react'
import { Plus } from 'lucide-react'
import AppShell from '../../components/AppShell.jsx'
import Button from '../../components/Button.jsx'
import ConfirmButton from '../../components/ConfirmButton.jsx'
import Drawer from '../../components/Drawer.jsx'
import Facts from '../../components/Facts.jsx'
import Notice from '../../components/Notice.jsx'
import PageHead from '../../components/PageHead.jsx'
import Panel from '../../components/Panel.jsx'
import Table, { RowButton } from '../../components/Table.jsx'
import { full_date, millions, plural } from '../../lib/format.js'
import { useServerForm } from '../../lib/useServerForm.js'
import { all_sales, find, matches, total } from '../../store/ledger.js'
import { useStore } from '../../store/Store.jsx'
import CustomerFields, {
  blank_customer,
  check_customer,
  clean_customer,
} from './CustomerFields.jsx'
import { SaleDetails } from './SalesPage.jsx'

function CustomerForm({ customer, on_close, on_saved }) {
  const { data, change } = useStore()
  const path = customer && `customers/${customer.id}/`
  const has_sales = data.sales.some((sale) => sale.customer === customer?.id)
  const form = useServerForm(customer ?? blank_customer, check_customer, async (values) => {
    const row = await change(
      customer ? 'PATCH' : 'POST',
      path ?? 'customers/',
      clean_customer(values),
      customer ? 'Customer updated' : 'Customer added',
    )
    on_saved(row.id)
    on_close()
  })
  const remove = () =>
    form.run(async () => {
      await change('DELETE', path, undefined, 'Customer deleted')
      on_close()
    })

  return (
    <Drawer title={customer ? `Edit ${customer.name}` : 'Add a customer'} on_close={on_close}>
      <form noValidate onSubmit={form.submit} className="space-y-8">
        <CustomerFields form={form} />
        <Notice>{form.failure?.message}</Notice>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button type="submit" disabled={form.busy}>
            {form.busy ? 'Saving' : 'Save customer'}
          </Button>
          {customer && !has_sales && (
            <ConfirmButton confirm="Click again to delete" on_confirm={remove}>
              Delete
            </ConfirmButton>
          )}
        </div>
      </form>
    </Drawer>
  )
}

export default function CustomersPage() {
  const { data } = useStore()
  const [search, set_search] = useState('')
  const [editing, set_editing] = useState(null)
  const [open, set_open] = useState(null)
  const sales = all_sales(data)
  const people = data.customers
    .map((item) => {
      const bought = sales.filter((sale) => sale.customer === item.id)
      return { ...item, bought, balance: total(bought, (sale) => sale.balance) }
    })
    .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name))
  const [selected, set_selected] = useState(people[0]?.id)
  const shown = people.filter((item) => matches(search, item.name, item.phone, item.city))
  const person = find(people, selected) ?? people[0]

  return (
    <AppShell role="dealer" search={search} on_search={set_search} search_label="Find a customer">
      <PageHead
        title="Customers"
        note={`${plural(people.length, 'customer')}, ${plural(people.filter((item) => item.balance).length, 'owes', 'owe')} you money`}
      >
        <Button onClick={() => set_editing('new')}>
          <Plus className="size-4" /> Add customer
        </Button>
      </PageHead>

      <div className="grid gap-10 lg:grid-cols-[19rem_1fr] xl:gap-14">
        <div>
          <ul
            className={`divide-line border-line h-fit divide-y ${shown.length ? 'border-y' : ''}`}
          >
            {shown.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={item.id === person?.id}
                  onClick={() => set_selected(item.id)}
                  className={`ease-glide flex w-full items-baseline justify-between gap-4 py-4 text-left text-sm transition-[padding] duration-500 ${item.id === person?.id ? 'border-accent border-l-[3px] pl-5' : 'hover:pl-2'}`}
                >
                  <span>
                    <span className="block font-semibold">{item.name}</span>
                    <span className="text-muted">{plural(item.bought.length, 'car')}</span>
                  </span>
                  <span className="figures text-accent-ink">
                    {item.balance ? millions(item.balance) : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {shown.length === 0 && (
            <p className="text-muted py-4 text-sm">
              {people.length
                ? 'No customer matches. Try a name, phone number or city.'
                : 'No customers yet. Add one here, or while recording a sale.'}
            </p>
          )}
        </div>

        {person && (
          <div key={person.id} className="settle min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="display text-4xl">{person.name}</h2>
                <p className="text-muted mt-3">
                  {person.balance ? `Owes ${millions(person.balance)}` : 'Owes nothing'}
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => set_editing(find(data.customers, person.id))}
              >
                Edit
              </Button>
            </div>
            <Panel title="Contact" className="mt-10">
              <Facts
                items={[
                  ['Phone', person.phone],
                  ['Email', person.email],
                  ['City', person.city],
                ]}
              />
            </Panel>
            <Panel title="Cars bought" className="mt-12">
              <Table
                label="Purchases"
                min="min-w-[520px]"
                count={person.bought.length}
                empty="No purchases yet."
                heads={['Date', 'Car', 'Price>', 'Left to pay>']}
              >
                {person.bought.map((sale) => (
                  <tr key={sale.id}>
                    <td className="figures text-muted">{full_date(sale.date)}</td>
                    <td>
                      <RowButton onClick={() => set_open(sale.id)}>{sale.name}</RowButton>
                    </td>
                    <td className="figures text-right">{millions(sale.price)}</td>
                    <td className="figures text-right">
                      {sale.balance ? millions(sale.balance) : 'Paid'}
                    </td>
                  </tr>
                ))}
              </Table>
            </Panel>
          </div>
        )}
      </div>

      {editing && (
        <CustomerForm
          customer={editing === 'new' ? null : editing}
          on_close={() => set_editing(null)}
          on_saved={set_selected}
        />
      )}
      {open && <SaleDetails id={open} on_close={() => set_open(null)} />}
    </AppShell>
  )
}
