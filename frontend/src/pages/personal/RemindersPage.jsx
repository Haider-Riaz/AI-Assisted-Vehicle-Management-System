import { useState } from 'react'
import { Plus } from 'lucide-react'
import AppShell from '../../components/AppShell.jsx'
import Button from '../../components/Button.jsx'
import ConfirmButton from '../../components/ConfirmButton.jsx'
import Drawer from '../../components/Drawer.jsx'
import { NoCars } from '../../components/Empty.jsx'
import Notice from '../../components/Notice.jsx'
import Field from '../../components/Field.jsx'
import PageHead from '../../components/PageHead.jsx'
import Panel from '../../components/Panel.jsx'
import SelectField from '../../components/SelectField.jsx'
import RoadAhead from '../../charts/RoadAhead.jsx'
import { today } from '../../lib/dates.js'
import { full_date, number, plural } from '../../lib/format.js'
import { useServerForm } from '../../lib/useServerForm.js'
import { required, to_number, whole_error } from '../../lib/validate.js'
import { car_name, due_text, find, open_reminders } from '../../store/ledger.js'
import { useStore } from '../../store/Store.jsx'

const as_text = (value) => (value ? String(value) : '')

function ReminderForm({ reminder, on_close }) {
  const { data, change } = useStore()
  const cars = data.cars.filter((car) => !car.archived || car.id === reminder?.car)
  const form = useServerForm(
    {
      title: reminder?.title ?? '',
      car: reminder?.car ?? (cars.length === 1 ? cars[0].id : ''),
      type: reminder?.type ?? 'Service',
      date: reminder?.date ?? '',
      mileage: as_text(reminder?.mileage),
      every_months: as_text(reminder?.every_months),
      every_km: as_text(reminder?.every_km),
      lead_days: String(reminder?.lead_days ?? 14),
      email: reminder?.email ?? true,
    },
    (values) => {
      const now = find(data.cars, values.car)?.mileage ?? 0
      const lead = whole_error(values.lead_days, 90)
      return {
        title: required(values.title, 'Name the reminder, like Oil change'),
        car: required(values.car, 'Choose a car'),
        date:
          !values.date && !values.mileage
            ? 'Set a date, a mileage or both'
            : values.date && values.date < today && values.date !== reminder?.date
              ? 'Choose today or a later date'
              : undefined,
        mileage: values.mileage
          ? (whole_error(values.mileage) ??
            (to_number(values.mileage) <= now && to_number(values.mileage) !== reminder?.mileage
              ? `Enter more than ${number(now)} km`
              : undefined))
          : undefined,
        every_months: values.every_months ? whole_error(values.every_months, 60) : undefined,
        every_km: values.every_km ? whole_error(values.every_km, 100000) : undefined,
        lead_days: lead,
      }
    },
    async (values) => {
      await change(
        reminder ? 'PATCH' : 'POST',
        reminder ? `reminders/${reminder.id}/` : 'reminders/',
        {
          ...values,
          date: values.date || null,
          mileage: values.mileage ? to_number(values.mileage) : null,
          every_months: to_number(values.every_months) || 0,
          every_km: to_number(values.every_km) || 0,
          lead_days: to_number(values.lead_days),
        },
        reminder ? 'Reminder updated' : 'Reminder set',
      )
      on_close()
    },
  )

  const remove = () =>
    form.run(async () => {
      await change('DELETE', `reminders/${reminder.id}/`, undefined, 'Reminder deleted')
      on_close()
    })

  return (
    <Drawer title={reminder ? 'Edit reminder' : 'Set a reminder'} on_close={on_close}>
      <form noValidate onSubmit={form.submit} className="space-y-6">
        <Field label="Reminder" maxLength={80} {...form.bind('title')} />
        <div className="grid grid-cols-2 gap-6">
          <SelectField
            label="Car"
            blank="Choose a car"
            options={cars.map((car) => [car.id, car_name(car)])}
            {...form.bind('car')}
          />
          <SelectField label="Type" options={['Service', 'Document']} {...form.bind('type')} />
          <Field label="Due on" type="date" {...form.bind('date')} />
          <Field
            label="Or at mileage, in km"
            inputMode="numeric"
            maxLength={9}
            {...form.bind('mileage')}
          />
          <Field
            label="Repeat every, in months"
            inputMode="numeric"
            maxLength={2}
            {...form.bind('every_months')}
          />
          <Field
            label="Repeat every, in km"
            inputMode="numeric"
            maxLength={6}
            {...form.bind('every_km')}
          />
        </div>
        <Field
          label="Warn me this many days before"
          inputMode="numeric"
          maxLength={2}
          {...form.bind('lead_days')}
        />
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={form.values.email}
            onChange={(event) => form.set('email', event.target.checked)}
            className="accent-accent size-4"
          />
          Email me as well
        </label>
        <Notice>{form.failure?.message}</Notice>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Button type="submit" disabled={form.busy}>
            {form.busy ? 'Saving' : 'Save reminder'}
          </Button>
          {reminder && (
            <ConfirmButton confirm="Click again to delete" on_confirm={remove}>
              Delete
            </ConfirmButton>
          )}
        </div>
      </form>
    </Drawer>
  )
}

export default function RemindersPage() {
  const { data, attempt } = useStore()
  const [editing, set_editing] = useState(null)
  const items = open_reminders(data)
  const late = items.filter((item) => item.late)
  const names = Object.fromEntries(data.cars.map((car) => [car.id, car.model]))
  const done = data.reminders.filter((item) => item.done_on)

  const step = (item, name, message) =>
    attempt('POST', `reminders/${item.id}/${name}/`, undefined, message, [
      'POST',
      `reminders/${item.id}/undo/`,
      undefined,
      'Undone',
    ])
  const finish = (item) =>
    step(item, 'done', (row) => (row.done_on ? 'Marked done' : `Done. Next one ${due_text(row)}`))
  const snooze = (item) => step(item, 'snooze', (row) => `Snoozed to ${full_date(row.date)}`)

  if (!data.cars.length)
    return (
      <AppShell role="personal">
        <PageHead title="Reminders" />
        <NoCars />
      </AppShell>
    )

  return (
    <AppShell role="personal">
      <PageHead
        title="Reminders"
        note={late.length ? `${plural(late.length, 'reminder')} overdue` : 'Nothing is overdue'}
      >
        <Button onClick={() => set_editing('new')}>
          <Plus className="size-4" /> Set reminder
        </Button>
      </PageHead>

      <Panel
        title="The next 90 days"
        note="Choose a sign to edit that reminder."
        className="hidden sm:block"
      >
        <RoadAhead
          items={items}
          names={names}
          on_select={(item) => set_editing(find(data.reminders, item.id))}
        />
      </Panel>

      <Panel title="All reminders" className="sm:mt-12">
        {items.length === 0 && (
          <p className="text-muted text-sm">No reminders yet. Set one for your next oil change.</p>
        )}
        <ul className="divide-line border-line divide-y border-b">
          {items.map((item) => (
            <li
              key={item.id}
              className="grid items-center gap-x-8 gap-y-3 py-5 md:grid-cols-[1fr_14rem_auto]"
            >
              <div>
                <p className="font-semibold">{item.title}</p>
                <p className="text-muted mt-0.5 text-sm">
                  {car_name(find(data.cars, item.car))}
                  {item.every_months > 0 && `, repeats every ${plural(item.every_months, 'month')}`}
                </p>
              </div>
              <div>
                <p className="figures text-sm">{due_text(item)}</p>
                <p
                  className={`mt-0.5 text-sm ${item.late ? 'text-loss font-semibold' : item.soon ? 'text-accent-ink font-semibold' : 'text-muted'}`}
                >
                  {item.note}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="px-3 py-2" onClick={() => finish(item)}>
                  Mark done
                </Button>
                {item.date && (
                  <Button variant="outline" className="px-3 py-2" onClick={() => snooze(item)}>
                    Snooze a week
                  </Button>
                )}
                <Button
                  variant="outline"
                  className="px-3 py-2"
                  onClick={() => set_editing(find(data.reminders, item.id))}
                >
                  Edit
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Panel>

      {done.length > 0 && (
        <Panel title="Done" className="mt-12">
          <ul className="text-muted space-y-2 text-sm">
            {done.map((item) => (
              <li key={item.id}>
                {item.title}, {names[item.car]}, {full_date(item.done_on)}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {editing && (
        <ReminderForm
          reminder={editing === 'new' ? null : editing}
          on_close={() => set_editing(null)}
        />
      )}
    </AppShell>
  )
}
