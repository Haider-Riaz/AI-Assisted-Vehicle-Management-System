import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'
import AppShell from '../../components/AppShell.jsx'
import Button from '../../components/Button.jsx'
import ConfirmButton from '../../components/ConfirmButton.jsx'
import Drawer from '../../components/Drawer.jsx'
import Facts from '../../components/Facts.jsx'
import Field from '../../components/Field.jsx'
import FileField from '../../components/FileField.jsx'
import Notice from '../../components/Notice.jsx'
import { NoStock } from '../../components/Empty.jsx'
import Photo from '../../components/Photo.jsx'
import PageHead from '../../components/PageHead.jsx'
import Segmented from '../../components/Segmented.jsx'
import SelectField from '../../components/SelectField.jsx'
import Table, { RowButton } from '../../components/Table.jsx'
import LandedSteps from '../../charts/LandedSteps.jsx'
import { stock_statuses } from '../../data/options.js'
import { today } from '../../lib/dates.js'
import { full_date, millions, plural } from '../../lib/format.js'
import { download_csv } from '../../lib/csv.js'
import { file_id } from '../../lib/files.js'
import { useServerForm } from '../../lib/useServerForm.js'
import { amount_error, past_date_error, required, to_number } from '../../lib/validate.js'
import { all_stock, find, matches, stock_view, total } from '../../store/ledger.js'
import { useStore } from '../../store/Store.jsx'

const last_year = Number(today.slice(0, 4)) + 1

function CarForm({ car, on_close }) {
  const { data, change, say } = useStore()
  const navigate = useNavigate()
  const sold = car?.status === 'Sold'
  const form = useServerForm(
    {
      make: car?.make ?? '',
      model: car?.model ?? '',
      year: car ? String(car.year) : '',
      chassis: car?.chassis ?? '',
      origin: car ? (car.imported ? 'imported' : 'local') : '',
      supplier: car?.supplier ?? '',
      acquired: car?.acquired ?? today,
      purchase: car ? String(car.costs.purchase) : '',
      asking: car ? String(car.asking) : '',
      supplier_owed: car ? String(car.supplier_owed) : '0',
      status: car?.status ?? 'In stock',
      photo: null,
    },
    (values) => {
      const year = Number(values.year)
      const chassis = values.chassis.trim().toUpperCase()
      const taken = data.stock.find((item) => item.chassis === chassis && item.id !== car?.id)
      return {
        origin: values.origin ? undefined : 'Choose local or imported',
        make: required(values.make, 'Enter the company'),
        model: required(values.model, 'Enter the model'),
        year:
          /^\d{4}$/.test(values.year) && year >= 1950 && year <= last_year
            ? undefined
            : `Enter a year from 1950 to ${last_year}`,
        chassis: !/^[A-Z0-9-]{6,20}$/.test(chassis)
          ? 'Use 6 to 20 letters, numbers or dashes'
          : taken
            ? `Already in stock as ${taken.code}`
            : undefined,
        supplier: required(values.supplier, 'Enter the supplier or seller'),
        acquired: past_date_error(values.acquired, today),
        purchase: amount_error(values.purchase),
        asking: amount_error(values.asking),
        supplier_owed: amount_error(values.supplier_owed, { zero: true }),
      }
    },
    async (values) => {
      const { make, model, year, chassis, supplier, acquired, status, photo } = values
      const imported = values.origin === 'imported'
      const row = await change(
        car ? 'PATCH' : 'POST',
        car ? `inventory/${car.id}/` : 'inventory/',
        {
          make,
          model,
          year,
          chassis,
          supplier,
          acquired,
          status,
          imported,
          purchase: to_number(values.purchase),
          asking: to_number(values.asking),
          supplier_owed: to_number(values.supplier_owed),
        },
        car
          ? 'Car updated'
          : imported
            ? 'Car added. Now enter its import costs'
            : 'Car added to stock',
      )
      on_close()
      if (photo) {
        try {
          const file = await file_id(photo)
          await change('POST', `inventory/${row.id}/photos/`, { file }, 'Car and photo saved')
        } catch {
          say('Car saved, but the photo did not upload. Add it again from the car’s page')
        }
      }
      if (!car && imported) navigate(`/dealer/import-costs?car=${row.id}`)
    },
  )

  return (
    <Drawer
      title={car ? `Edit ${car.make} ${car.model}` : 'Add a car to stock'}
      on_close={on_close}
    >
      <form noValidate onSubmit={form.submit} className="space-y-6">
        <div>
          <Segmented
            label="Origin"
            value={form.values.origin}
            on_change={(value) => form.set('origin', value)}
            options={[
              ['local', 'Local'],
              ['imported', 'Imported'],
            ]}
          />
          {form.errors.origin && <p className="text-loss mt-1.5 text-xs">{form.errors.origin}</p>}
        </div>
        <div className="grid grid-cols-2 gap-6">
          <Field label="Company" maxLength={40} {...form.bind('make')} />
          <Field label="Model" maxLength={40} {...form.bind('model')} />
          <Field label="Year" inputMode="numeric" maxLength={4} {...form.bind('year')} />
          <Field label="Chassis number" maxLength={20} {...form.bind('chassis')} />
          <Field label="Supplier or seller" maxLength={80} {...form.bind('supplier')} />
          <Field label="Bought on" type="date" max={today} {...form.bind('acquired')} />
          <Field
            label="Purchase price, PKR"
            inputMode="decimal"
            maxLength={14}
            {...form.bind('purchase')}
          />
          <Field
            label="Asking price, PKR"
            inputMode="decimal"
            maxLength={14}
            {...form.bind('asking')}
          />
          <Field
            label="Still owed to supplier, PKR"
            inputMode="decimal"
            maxLength={14}
            {...form.bind('supplier_owed')}
          />
          {!sold && (
            <SelectField label="Status" options={stock_statuses} {...form.bind('status')} />
          )}
        </div>
        <FileField
          label="Photo (optional)"
          images_only
          value={form.values.photo}
          on_change={(file) => form.set('photo', file)}
        />
        <Notice>{form.failure?.message}</Notice>
        <Button type="submit" disabled={form.busy}>
          {form.busy
            ? 'Saving'
            : car
              ? 'Save car'
              : form.values.origin === 'imported'
                ? 'Save and enter import costs'
                : 'Add to stock'}
        </Button>
      </form>
    </Drawer>
  )
}

function CarDetails({ id, on_edit, on_close }) {
  const { data, change, attempt } = useStore()
  const navigate = useNavigate()
  const form = useServerForm(
    {},
    () => ({}),
    async () => {},
  )
  const found = find(data.stock, id)
  if (!found) return null
  const car = stock_view(found)
  const sold = car.status === 'Sold'
  const linked = total(data.bills.filter((bill) => bill.car === id))
  const path = `inventory/${id}/`

  const move = (status) =>
    attempt('PATCH', path, { status }, `Moved to ${status.toLowerCase()}`, [
      'PATCH',
      path,
      { status: car.status },
      'Undone',
    ])
  const add_photo = (photo) =>
    form.run(async () => {
      const file = await file_id(photo)
      await change('POST', `${path}photos/`, { file }, 'Photo added')
    })
  const remove = () =>
    form.run(async () => {
      await change('DELETE', path, undefined, 'Car deleted')
      on_close()
    })

  return (
    <Drawer title={car.name} note={`${car.code}, chassis ${car.chassis}`} on_close={on_close}>
      <div className="space-y-8">
        {car.photos.map((photo) => (
          <Photo
            key={photo.id}
            value={photo}
            alt={car.name}
            on_remove={() =>
              attempt('DELETE', `${path}photos/${photo.id}/`, undefined, 'Photo removed')
            }
          />
        ))}
        {sold ? (
          <p className="text-accent-ink font-semibold">Sold</p>
        ) : (
          <Segmented
            label="Status"
            value={car.status}
            on_change={move}
            options={stock_statuses.map((status) => [status, status])}
          />
        )}
        <LandedSteps car={car} />
        <Facts
          items={[
            ['Origin', car.imported ? 'Imported' : 'Local'],
            ['Supplier', car.supplier],
            ['Bought on', full_date(car.acquired)],
            ['Owed to supplier', car.supplier_owed ? millions(car.supplier_owed) : 'Nothing'],
            ['Showroom expenses on this car', linked ? millions(linked) : 'None'],
            ...(car.imported
              ? [
                  [
                    'Rates',
                    car.rate_date
                      ? `${car.rate_source}, ${full_date(car.rate_date)}`
                      : car.rate_source || 'Not entered yet',
                  ],
                ]
              : []),
          ]}
        />
        <FileField
          label={form.busy ? 'Saving' : 'Add a photo'}
          images_only
          value={null}
          error={form.errors.file}
          on_change={add_photo}
        />
        <Notice>{form.failure?.message}</Notice>
        <div className="flex flex-wrap gap-3">
          {!sold && car.status !== 'In transit' && (
            <Button onClick={() => navigate(`/dealer/sales?new=1&car=${id}`)}>Record sale</Button>
          )}
          {car.imported && (
            <Button variant="outline" onClick={() => navigate(`/dealer/import-costs?car=${id}`)}>
              Import costs
            </Button>
          )}
          <Button variant="outline" onClick={on_edit}>
            Edit
          </Button>
          {!sold && !linked && (
            <ConfirmButton confirm="Click again to delete" on_confirm={remove}>
              Delete
            </ConfirmButton>
          )}
        </div>
      </div>
    </Drawer>
  )
}

export default function InventoryPage() {
  const { data } = useStore()
  const [params, set_params] = useSearchParams()
  const [search, set_search] = useState('')
  const [origin, set_origin] = useState('all')
  const [status, set_status] = useState('unsold')
  const [open, set_open] = useState(null)
  const [editing, set_editing] = useState(null)

  // opened by a link
  useEffect(() => {
    if (params.has('new')) set_editing('new')
  }, [params])

  const cars = all_stock(data)
  const unsold = cars.filter((item) => item.status !== 'Sold')
  const rows = cars
    .filter((item) => origin === 'all' || item.imported === (origin === 'imported'))
    .filter((item) =>
      status === 'unsold' ? item.status !== 'Sold' : !status || item.status === status,
    )
    .filter((item) => matches(search, item.name, item.code, item.chassis, item.supplier))
    .sort((a, b) => b.days - a.days)
  const oldest = Math.max(1, ...rows.map((item) => item.days))

  const download = () =>
    download_csv(
      'inventory',
      [
        'Stock ID',
        'Car',
        'Chassis',
        'Origin',
        'Status',
        'Bought on',
        'Supplier',
        'Total cost (PKR)',
        'Asking price (PKR)',
        'Expected profit (PKR)',
      ],
      rows.map((item) => [
        item.code,
        item.name,
        item.chassis,
        item.imported ? 'Imported' : 'Local',
        item.status,
        item.acquired,
        item.supplier,
        item.landed,
        item.asking,
        item.profit,
      ]),
    )

  return (
    <AppShell
      role="dealer"
      search={search}
      on_search={set_search}
      search_label="Find a car or chassis number"
    >
      <PageHead
        title="Inventory"
        note={`${plural(unsold.length, 'car')} unsold, ${millions(total(unsold, (item) => item.landed))} at cost`}
      >
        <Button variant="outline" onClick={download} disabled={!rows.length}>
          <Download className="size-4" /> Download CSV
        </Button>
        <Button onClick={() => set_editing('new')}>
          <Plus className="size-4" /> Add car
        </Button>
      </PageHead>

      {!cars.length && <NoStock />}
      {cars.length > 0 && (
        <>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-5">
            <Segmented
              label="Origin"
              value={origin}
              on_change={set_origin}
              options={[
                ['all', 'All'],
                ['imported', 'Imported'],
                ['local', 'Local'],
              ]}
            />
            <div className="w-44">
              <SelectField
                label="Status"
                value={status}
                onChange={(event) => set_status(event.target.value)}
                blank="Every status"
                options={[['unsold', 'Unsold'], ...stock_statuses, 'Sold']}
              />
            </div>
          </div>

          <Table
            label="Cars"
            min="min-w-[860px]"
            count={rows.length}
            empty="No cars match. Change the filters or add a car."
            heads={[
              'Car',
              'Origin',
              'Status',
              'Days in stock',
              'Cost>',
              'Asking>',
              'Expected profit>',
            ]}
          >
            {rows.map((item, i) => (
              <tr key={item.id}>
                <td>
                  <RowButton onClick={() => set_open(item.id)}>{item.name}</RowButton>
                  <span className="figures text-muted mt-0.5 block text-xs">{item.code}</span>
                </td>
                <td className="text-muted">{item.imported ? 'Imported' : 'Local'}</td>
                <td>
                  <span
                    className={item.status === 'In stock' ? '' : 'text-accent-ink font-semibold'}
                  >
                    {item.status}
                  </span>
                </td>
                <td>
                  {item.status === 'Sold' ? (
                    <span className="text-muted">Sold</span>
                  ) : (
                    <span className="flex items-center gap-3">
                      <span className="figures w-8">{item.days}</span>
                      <span className="bg-sunken h-1.5 w-24">
                        <span
                          className={`extend block h-full ${item.days > 60 ? 'bg-loss' : 'bg-accent'}`}
                          style={{
                            width: `${(item.days / oldest) * 100}%`,
                            animationDelay: `${i * 50}ms`,
                          }}
                        />
                      </span>
                    </span>
                  )}
                </td>
                <td className="figures text-right">{millions(item.landed)}</td>
                <td className="figures text-right">{millions(item.asking)}</td>
                <td
                  className={`figures text-right ${item.profit < 0 ? 'text-loss' : 'text-accent-ink'}`}
                >
                  {millions(item.profit)}
                </td>
              </tr>
            ))}
          </Table>
          <p className="text-muted mt-3 text-sm">
            A red bar means the car has been in stock for over 60 days.
          </p>
        </>
      )}

      {open && (
        <CarDetails
          id={open}
          on_close={() => set_open(null)}
          on_edit={() => {
            set_editing(find(data.stock, open))
            set_open(null)
          }}
        />
      )}
      {editing && (
        <CarForm
          car={editing === 'new' ? null : editing}
          on_close={() => {
            set_editing(null)
            if (params.has('new')) set_params({}, { replace: true })
          }}
        />
      )}
    </AppShell>
  )
}
