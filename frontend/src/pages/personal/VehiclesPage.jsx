import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import AppShell from '../../components/AppShell.jsx'
import Button from '../../components/Button.jsx'
import Notice from '../../components/Notice.jsx'
import { NoCars } from '../../components/Empty.jsx'
import Drawer from '../../components/Drawer.jsx'
import Facts from '../../components/Facts.jsx'
import Field from '../../components/Field.jsx'
import PageHead from '../../components/PageHead.jsx'
import Panel from '../../components/Panel.jsx'
import Plate from '../../components/Plate.jsx'
import SelectField from '../../components/SelectField.jsx'
import Shares from '../../charts/Shares.jsx'
import { expense_categories, fuel_types, ownership_types } from '../../data/options.js'
import { today } from '../../lib/dates.js'
import { full_date, number, pkr, plural } from '../../lib/format.js'
import { useServerForm } from '../../lib/useServerForm.js'
import { required, to_number, whole_error } from '../../lib/validate.js'
import { by_date, car_name, find, open_reminders, total } from '../../store/ledger.js'
import { useStore } from '../../store/Store.jsx'

const this_year = Number(today.slice(0, 4))

function VehicleForm({ car, on_close, on_saved }) {
  const { data, change } = useStore()
  const form = useServerForm(
    car
      ? { ...car, year: String(car.year), mileage: String(car.mileage) }
      : {
          make: '',
          model: '',
          year: '',
          plate: '',
          chassis: '',
          mileage: '',
          fuel: 'Petrol',
          ownership: 'Owned',
        },
    (values) => {
      const year = Number(values.year)
      const plate = values.plate.trim().toUpperCase()
      return {
        make: required(values.make, 'Enter the company, like Honda'),
        model: required(values.model, 'Enter the model, like Civic'),
        year:
          /^\d{4}$/.test(values.year) && year >= 1950 && year <= this_year + 1
            ? undefined
            : `Enter a year from 1950 to ${this_year + 1}`,
        mileage: whole_error(values.mileage),
        plate:
          required(plate, 'Enter the registration number') ??
          (data.cars.some((item) => item.plate === plate && item.id !== car?.id)
            ? 'You already have a car with this number'
            : undefined),
        chassis:
          values.chassis.trim() && !/^[a-z0-9-]{6,20}$/i.test(values.chassis.trim())
            ? 'Use 6 to 20 letters, numbers or dashes'
            : undefined,
      }
    },
    async ({ make, model, year, plate, chassis, mileage, fuel, ownership }) => {
      const body = { make, model, year, plate, chassis, fuel, ownership }
      const row = await change(
        car ? 'PATCH' : 'POST',
        car ? `vehicles/${car.id}/` : 'vehicles/',
        { ...body, mileage: to_number(mileage) },
        car ? 'Car updated' : 'Car added',
      )
      on_saved(row.id)
      on_close()
    },
  )

  return (
    <Drawer title={car ? `Edit ${car_name(car)}` : 'Add a car'} on_close={on_close}>
      <form noValidate onSubmit={form.submit} className="space-y-6">
        <div className="grid grid-cols-2 gap-6">
          <Field label="Company" maxLength={40} {...form.bind('make')} />
          <Field label="Model" maxLength={40} {...form.bind('model')} />
          <Field label="Year" inputMode="numeric" maxLength={4} {...form.bind('year')} />
          <Field
            label="Mileage in km"
            inputMode="numeric"
            maxLength={9}
            {...form.bind('mileage')}
          />
        </div>
        <Field label="Registration number" maxLength={12} {...form.bind('plate')} />
        <Field label="Chassis number (optional)" maxLength={20} {...form.bind('chassis')} />
        <div className="grid grid-cols-2 gap-6">
          <SelectField label="Fuel" options={fuel_types} {...form.bind('fuel')} />
          <SelectField label="Ownership" options={ownership_types} {...form.bind('ownership')} />
        </div>
        <Notice>{form.failure?.message}</Notice>
        <Button type="submit" disabled={form.busy}>
          {form.busy ? 'Saving' : car ? 'Save car' : 'Add car'}
        </Button>
      </form>
    </Drawer>
  )
}

export default function VehiclesPage() {
  const { data, attempt } = useStore()
  const [params, set_params] = useSearchParams()
  const [selected, set_selected] = useState(data.cars.find((car) => !car.archived)?.id)
  const [editing, set_editing] = useState(null)

  // opened by a link
  useEffect(() => {
    if (params.has('new')) set_editing('new')
  }, [params])

  const car = find(data.cars, selected) ?? data.cars[0]
  const year = String(this_year)
  const rows = by_date(data.expenses.filter((item) => item.car === car?.id))
  const spent = data.totals.filter((item) => item.car === car?.id && item.month.startsWith(year))
  const history = rows.filter((item) => item.category === 'Service' || item.category === 'Repair')
  const next = open_reminders(data).find((item) => item.car === car?.id)
  const spent_on = (id) =>
    total(data.totals.filter((item) => item.car === id && item.month.startsWith(year)))

  function archive() {
    const path = `vehicles/${car.id}/`
    attempt(
      'PATCH',
      path,
      { archived: !car.archived },
      car.archived ? 'Car restored' : 'Car archived. Its records are kept',
      ['PATCH', path, { archived: car.archived }, 'Undone'],
    )
  }

  return (
    <AppShell role="personal">
      <PageHead title="Vehicles">
        <Button onClick={() => set_editing('new')}>
          <Plus className="size-4" /> Add car
        </Button>
      </PageHead>

      {!car && <NoCars />}
      <div className="grid gap-10 lg:grid-cols-[17rem_1fr] xl:gap-14">
        <ul className={`divide-line border-line h-fit divide-y ${car ? 'border-y' : ''}`}>
          {data.cars.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                aria-pressed={item.id === car.id}
                onClick={() => set_selected(item.id)}
                className={`ease-glide block w-full py-5 text-left transition-[padding,opacity] duration-500 ${item.id === car.id ? 'border-accent border-l-[3px] pl-5' : 'opacity-60 hover:pl-2 hover:opacity-100'}`}
              >
                <Plate className="text-lg">{item.plate}</Plate>
                <span className="mt-3 block text-sm font-semibold">
                  {car_name(item)} {item.year}
                </span>
                <span className="text-muted mt-0.5 block text-sm">
                  {item.archived ? 'Archived' : `${pkr(spent_on(item.id))} in ${year}`}
                </span>
              </button>
            </li>
          ))}
        </ul>

        {car && (
          <div key={car.id} className="settle min-w-0">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="display text-4xl">{car_name(car)}</h2>
                <p className="figures text-accent-ink mt-3 text-2xl">{number(car.mileage)} km</p>
              </div>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => set_editing(car)}>
                  Edit
                </Button>
                <Button variant="outline" onClick={archive}>
                  {car.archived ? 'Restore' : 'Archive'}
                </Button>
              </div>
            </div>

            <div className="mt-10 grid gap-x-10 gap-y-12 xl:grid-cols-2">
              <Panel
                title={`Cost in ${year}`}
                note={`${pkr(total(spent))} across ${plural(
                  total(spent, (item) => item.count),
                  'expense',
                )}`}
              >
                <Shares
                  format={pkr}
                  items={expense_categories.map((name) => [
                    name,
                    total(spent.filter((item) => item.category === name)),
                  ])}
                />
              </Panel>
              <Panel title="Details">
                <Facts
                  items={[
                    ['Registration', car.plate],
                    ['Chassis number', car.chassis],
                    ['Year', car.year],
                    ['Fuel', car.fuel],
                    ['Ownership', car.ownership],
                    ['Next due', next && `${next.title}, ${next.note}`],
                  ]}
                />
              </Panel>
            </div>

            <Panel title="Maintenance history" className="mt-12">
              {history.length ? (
                <ol className="border-accent ml-1 border-l-2">
                  {history.slice(0, 12).map((item, i) => (
                    <li
                      key={item.id}
                      className="settle relative grid grid-cols-[1fr_auto] gap-x-6 py-3 pl-7"
                      style={{ animationDelay: `${i * 60}ms` }}
                    >
                      <span
                        className={`border-accent absolute top-[18px] -left-[7px] size-3 rounded-full border-2 ${item.category === 'Repair' ? 'bg-canvas' : 'bg-accent'}`}
                      />
                      <span>
                        <span className="block text-sm font-medium">{item.note}</span>
                        <span className="text-muted block text-sm">
                          {item.category}, {full_date(item.date)}
                        </span>
                      </span>
                      <span className="figures text-sm">{pkr(item.amount)}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-muted text-sm">
                  No service or repair yet. Log one on the Expenses page and it appears here.
                </p>
              )}
            </Panel>
          </div>
        )}
      </div>

      {editing && (
        <VehicleForm
          car={editing === 'new' ? null : editing}
          on_close={() => {
            set_editing(null)
            set_params({}, { replace: true })
          }}
          on_saved={set_selected}
        />
      )}
    </AppShell>
  )
}
