import Button from '../../components/Button.jsx'
import ConfirmButton from '../../components/ConfirmButton.jsx'
import Drawer from '../../components/Drawer.jsx'
import Field from '../../components/Field.jsx'
import FileLink from '../../components/FileLink.jsx'
import Notice from '../../components/Notice.jsx'
import FileField from '../../components/FileField.jsx'
import SelectField from '../../components/SelectField.jsx'
import { expense_categories } from '../../data/options.js'
import { today } from '../../lib/dates.js'
import { file_id } from '../../lib/files.js'
import { useServerForm } from '../../lib/useServerForm.js'
import {
  amount_error,
  past_date_error,
  required,
  to_number,
  whole_error,
} from '../../lib/validate.js'
import { car_name, find } from '../../store/ledger.js'
import { useStore } from '../../store/Store.jsx'

export default function ExpenseForm({ expense, on_close }) {
  const { data, change } = useStore()
  const cars = data.cars.filter((car) => !car.archived || car.id === expense?.car)
  const form = useServerForm(
    {
      car: expense?.car ?? (cars.length === 1 ? cars[0].id : ''),
      category: expense?.category ?? 'Fuel',
      amount: expense ? String(expense.amount) : '',
      date: expense?.date ?? today,
      note: expense?.note ?? '',
      mileage: '',
      receipt: expense?.receipt ?? null,
    },
    (values) => ({
      car: required(values.car, 'Choose a car'),
      amount: amount_error(values.amount, { max: 10000000 }),
      date: past_date_error(values.date, today),
      note: required(values.note, 'Say what it was for, like 26 litres'),
      mileage: check_mileage(values),
    }),
    async (values) => {
      const { car, category, date, note } = values
      const body = { car, category, date, note, amount: to_number(values.amount) }
      if (!expense) body.mileage = values.mileage ? to_number(values.mileage) : null
      body.receipt = await file_id(values.receipt)
      await change(
        expense ? 'PATCH' : 'POST',
        expense ? `expenses/${expense.id}/` : 'expenses/',
        body,
        ({ reset }) =>
          expense
            ? 'Expense updated'
            : reset
              ? `Expense saved and “${reset}” reset`
              : 'Expense saved',
      )
      on_close()
    },
  )
  const { receipt } = form.values

  function check_mileage(values) {
    if (!values.mileage) return undefined
    const problem = whole_error(values.mileage)
    const known = find(data.cars, values.car)?.mileage ?? 0
    if (problem || values.date !== today) return problem
    return to_number(values.mileage) < known
      ? `The last reading was ${known.toLocaleString('en-US')} km`
      : undefined
  }

  const remove = () =>
    form.run(async () => {
      await change('DELETE', `expenses/${expense.id}/`, undefined, 'Expense deleted')
      on_close()
    })

  return (
    <Drawer title={expense ? 'Edit expense' : 'Log an expense'} on_close={on_close}>
      <form noValidate onSubmit={form.submit} className="space-y-6">
        <SelectField
          label="Car"
          blank="Choose a car"
          options={cars.map((car) => [car.id, `${car_name(car)}, ${car.plate}`])}
          {...form.bind('car')}
        />
        <div className="grid grid-cols-2 gap-6">
          <SelectField label="Category" options={expense_categories} {...form.bind('category')} />
          <Field label="Date" type="date" max={today} {...form.bind('date')} />
        </div>
        <Field label="Amount in PKR" inputMode="decimal" maxLength={14} {...form.bind('amount')} />
        <Field label="What was it for?" maxLength={120} {...form.bind('note')} />
        {!expense && (
          <Field
            label="Mileage now, in km (optional)"
            inputMode="numeric"
            maxLength={9}
            {...form.bind('mileage')}
            hint={
              form.values.category === 'Service'
                ? 'A service also resets this car’s next service reminder.'
                : undefined
            }
          />
        )}
        <FileField
          label="Receipt (optional)"
          value={receipt}
          error={form.errors.receipt || form.errors.file}
          on_change={(file) => form.set('receipt', file)}
        />
        {receipt && <FileLink value={receipt}>Open receipt</FileLink>}
        <Notice>{form.failure?.message}</Notice>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Button type="submit" disabled={form.busy}>
            {form.busy ? 'Saving' : 'Save expense'}
          </Button>
          {expense && (
            <ConfirmButton confirm="Click again to delete" on_confirm={remove}>
              Delete
            </ConfirmButton>
          )}
        </div>
      </form>
    </Drawer>
  )
}
