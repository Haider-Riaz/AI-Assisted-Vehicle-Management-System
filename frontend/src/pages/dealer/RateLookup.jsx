import { useState } from 'react'
import Button from '../../components/Button.jsx'
import Field from '../../components/Field.jsx'
import Notice from '../../components/Notice.jsx'
import Segmented from '../../components/Segmented.jsx'
import SelectField from '../../components/SelectField.jsx'
import { fuel_types } from '../../data/options.js'
import { post } from '../../lib/api.js'
import { useServerForm } from '../../lib/useServerForm.js'

const rate_labels = {
  customs_duty: 'Customs duty',
  additional_customs_duty: 'Additional customs duty',
  regulatory_duty: 'Regulatory duty',
  excise_duty: 'Federal excise duty',
  sales_tax: 'Sales tax',
  value_addition_tax: 'Value addition tax',
  income_tax: 'Advance income tax',
}
const names = Object.keys(rate_labels)
const site = (url) => new URL(url).hostname.replace('www.', '')

const rate_error = (value) =>
  !value || (/^\d{1,3}(\.\d{1,2})?$/.test(value) && Number(value) <= 300)
    ? undefined
    : 'Enter 0 to 300'

// percentages to charges, calculated by the server
function RateForm({ found, amounts, on_use }) {
  const form = useServerForm(
    Object.fromEntries(names.map((name) => [name, found.rates[name]?.toString() ?? ''])),
    (values) => Object.fromEntries(names.map((name) => [name, rate_error(values[name])])),
    async (values) => {
      const rates = Object.fromEntries(names.map((name) => [name, values[name] || '0']))
      const charges = await post('dealer/import-duty/', { ...amounts, rates })
      on_use(charges, found)
    },
  )
  const unknown = names.filter((name) => found.rates[name] === null)

  return (
    <form onSubmit={form.submit} noValidate className="settle mt-8 space-y-6">
      <p className="text-sm">
        Read today from{' '}
        <a
          href={found.source}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent-ink font-semibold underline-offset-4 hover:underline"
        >
          {site(found.source)}
        </a>
        . Check each rate before you use it.
      </p>
      <div className="grid grid-cols-2 gap-6">
        {names.map((name) => (
          <Field
            key={name}
            label={`${rate_labels[name]}, %`}
            inputMode="decimal"
            maxLength={6}
            hint={found.rates[name] === null ? 'Not found' : undefined}
            {...form.bind(name)}
          />
        ))}
      </div>
      {unknown.length > 0 && (
        <p className="text-muted text-sm">
          A rate that was not found counts as 0 until you type it in.
        </p>
      )}
      {found.note && <p className="text-muted text-sm">{found.note}</p>}
      <Notice>{form.failure?.message}</Notice>
      <Button type="submit" disabled={form.busy || !amounts}>
        {form.busy ? 'Calculating' : 'Fill in duty and taxes'}
      </Button>
      {!amounts && <p className="text-muted text-sm">Enter the purchase price first.</p>}
    </form>
  )
}

export default function RateLookup({ amounts, on_use }) {
  const [found, set_found] = useState(null)
  const form = useServerForm(
    { engine_cc: '', fuel: 'Petrol', condition: 'used' },
    (values) => ({
      engine_cc:
        /^\d{2,4}$/.test(values.engine_cc) &&
        Number(values.engine_cc) >= 50 &&
        Number(values.engine_cc) <= 9000
          ? undefined
          : 'Enter the engine size, like 1300',
    }),
    async ({ engine_cc, fuel, condition }) => {
      set_found(null)
      const used = condition === 'used'
      set_found(await post('dealer/import-rates/', { engine_cc: Number(engine_cc), fuel, used }))
    },
  )

  return (
    <div>
      <form onSubmit={form.submit} noValidate className="space-y-6">
        <div className="grid grid-cols-2 gap-6">
          <Field
            label="Engine size in cc"
            inputMode="numeric"
            maxLength={4}
            {...form.bind('engine_cc')}
          />
          <SelectField label="Fuel" options={fuel_types} {...form.bind('fuel')} />
          <Segmented
            label="Condition"
            className="col-span-2"
            value={form.values.condition}
            on_change={(value) => form.set('condition', value)}
            options={[
              ['used', 'Used'],
              ['new', 'New'],
            ]}
          />
        </div>
        <Notice>{form.failure?.message}</Notice>
        <Button type="submit" variant="outline" disabled={form.busy}>
          {form.busy ? 'Reading the rate pages' : 'Find rates'}
        </Button>
      </form>
      {found && (
        <RateForm
          key={JSON.stringify(found.rates)}
          found={found}
          amounts={amounts}
          on_use={on_use}
        />
      )}
    </div>
  )
}
