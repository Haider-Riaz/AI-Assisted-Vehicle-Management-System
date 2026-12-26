import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AppShell from '../../components/AppShell.jsx'
import Button from '../../components/Button.jsx'
import Drawer from '../../components/Drawer.jsx'
import Field from '../../components/Field.jsx'
import Notice from '../../components/Notice.jsx'
import PageHead from '../../components/PageHead.jsx'
import Panel from '../../components/Panel.jsx'
import Segmented from '../../components/Segmented.jsx'
import SelectField from '../../components/SelectField.jsx'
import LandedSteps from '../../charts/LandedSteps.jsx'
import { cost_labels, currencies } from '../../data/options.js'
import { today } from '../../lib/dates.js'
import { pkr } from '../../lib/format.js'
import { useServerForm } from '../../lib/useServerForm.js'
import { amount_error, past_date_error, required, to_number } from '../../lib/validate.js'
import { api } from '../../lib/api.js'
import { find, total } from '../../store/ledger.js'
import { useStore } from '../../store/Store.jsx'
import RateLookup from './RateLookup.jsx'

const charges = ['freight', 'insurance', 'duty', 'taxes', 'port', 'transport', 'other']
const by_hand = 'Entered by hand'
const safe = (value) => to_number(value) || 0

function CostForm({ car }) {
  const { change } = useStore()
  const form = useServerForm(
    {
      price: car ? String(car.foreign?.amount ?? car.costs.purchase) : '',
      currency: car ? (car.foreign?.currency ?? 'PKR') : 'JPY',
      rate: car ? String(car.foreign?.rate ?? 1) : '',
      ...Object.fromEntries(
        charges.map((key) => [key, car?.costs[key] ? String(car.costs[key]) : '']),
      ),
      source_type: car?.rate_source && car.rate_source !== by_hand ? 'official' : 'hand',
      source: car?.rate_source === by_hand ? '' : (car?.rate_source ?? ''),
      rate_date: car?.rate_date || today,
      asking: car ? String(car.asking) : '',
    },
    (values) => ({
      price: amount_error(values.price, { max: 1e10 }),
      rate:
        values.currency === 'PKR'
          ? undefined
          : /^\d+(\.\d{1,4})?$/.test(values.rate) && Number(values.rate) > 0
            ? undefined
            : 'Enter the rate, like 280.50',
      ...Object.fromEntries(
        charges.map((key) => [
          key,
          values[key] ? amount_error(values[key], { zero: true }) : undefined,
        ]),
      ),
      source:
        values.source_type === 'official'
          ? required(values.source, 'Name the source, such as a customs notice')
          : undefined,
      rate_date:
        values.source_type === 'official' ? past_date_error(values.rate_date, today) : undefined,
    }),
    async (values) => {
      const official = values.source_type === 'official'
      await change(
        'POST',
        `inventory/${car.id}/import-costs/`,
        {
          price: to_number(values.price),
          currency: values.currency,
          rate: values.currency === 'PKR' ? '1' : values.rate,
          charges: Object.fromEntries(charges.map((key) => [key, to_number(values[key]) || 0])),
          rate_source: official ? values.source : by_hand,
          rate_date: official ? values.rate_date : null,
        },
        (row) => `Landed cost saved: ${pkr(row.landed)}`,
      )
    },
  )
  const { values, set } = form
  const rate = values.currency === 'PKR' ? 1 : Number(values.rate) || 0
  const purchase = Math.round(safe(values.price) * rate)
  const costs = { purchase, ...Object.fromEntries(charges.map((key) => [key, safe(values[key])])) }
  const parts = Object.entries(costs)
    .filter(([, amount]) => amount)
    .map(([key, amount]) => ({ key, label: cost_labels[key], amount }))
  const landed = total(parts)
  const asking = safe(values.asking)
  const amounts = purchase > 0 && {
    purchase,
    freight: costs.freight,
    insurance: costs.insurance,
  }

  // today's exchange rate
  const [exchange, set_exchange] = useState({})
  const [finding, set_finding] = useState(false)
  async function fetch_rate() {
    const { currency } = values
    set_exchange({ busy: true })
    try {
      const { rate: today_rate } = await api('GET', `dealer/exchange-rate/${currency}/`)
      set('rate', String(today_rate))
      set_exchange({ currency })
    } catch (error) {
      set_exchange({ failure: error.message })
    }
  }

  function use_rates({ duty, taxes }, found) {
    set('duty', String(duty))
    set('taxes', String(taxes))
    set('source_type', 'official')
    set('source', found.source.slice(0, 160))
    set('rate_date', found.date)
    set_finding(false)
  }
  const live = { id: 'live', imported: true, parts, landed, asking, profit: asking - landed }

  return (
    <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[1fr_22rem]">
      <form noValidate onSubmit={form.submit} className="space-y-10">
        <Panel title="Purchase price" note="As paid to the overseas seller">
          <div className="grid gap-6 sm:grid-cols-3">
            <Field label="Price" inputMode="decimal" maxLength={14} {...form.bind('price')} />
            <SelectField label="Currency" options={currencies} {...form.bind('currency')} />
            {values.currency !== 'PKR' && (
              <Field
                label={`PKR for 1 ${values.currency}`}
                inputMode="decimal"
                maxLength={10}
                {...form.bind('rate')}
              />
            )}
          </div>
          {values.currency !== 'PKR' && (
            <div className="mt-4 space-y-3 text-sm">
              <button
                type="button"
                onClick={fetch_rate}
                disabled={exchange.busy}
                className="text-accent-ink font-semibold underline-offset-4 hover:underline disabled:opacity-60"
              >
                {exchange.busy ? 'Getting the rate' : 'Use today’s market rate'}
              </button>
              {exchange.currency === values.currency && (
                <p className="text-muted">
                  Customs and your bank use their own rate, which can differ.{' '}
                  <a
                    href="https://www.exchangerate-api.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4"
                  >
                    Rates By Exchange Rate API
                  </a>
                </p>
              )}
              <Notice>{exchange.failure}</Notice>
            </div>
          )}
        </Panel>

        <Panel
          title="Charges in PKR"
          note="Leave a charge empty if it does not apply"
          action={
            <Button
              type="button"
              variant="outline"
              className="px-3 py-2"
              onClick={() => set_finding(true)}
            >
              Find duty and tax rates
            </Button>
          }
        >
          <div className="grid gap-6 sm:grid-cols-2">
            {charges.map((key) => (
              <Field
                key={key}
                label={cost_labels[key]}
                inputMode="decimal"
                maxLength={14}
                {...form.bind(key)}
              />
            ))}
          </div>
        </Panel>

        <Panel
          title="Where did the duty and tax rates come from?"
          note="Rates change, so every calculation keeps its source"
        >
          <Segmented
            className="max-w-sm"
            label="Rate source"
            value={values.source_type}
            on_change={(value) => set('source_type', value)}
            options={[
              ['hand', by_hand],
              ['official', 'A named source'],
            ]}
          />
          {values.source_type === 'official' && (
            <div className="settle mt-6 grid gap-6 sm:grid-cols-2">
              <Field label="Source" maxLength={160} {...form.bind('source')} />
              <Field label="Rates dated" type="date" max={today} {...form.bind('rate_date')} />
            </div>
          )}
        </Panel>

        {car ? (
          <div className="space-y-5">
            <Notice>{form.failure?.message}</Notice>
            <Button type="submit" disabled={form.busy}>
              {form.busy ? 'Saving' : 'Save landed cost'}
            </Button>
          </div>
        ) : (
          <p className="text-muted text-sm">
            An estimate is not saved. Once you buy the car, add it to Inventory and enter its costs
            there.
          </p>
        )}
      </form>

      <div className="h-fit lg:sticky lg:top-24">
        <Panel title={car ? 'Landed cost' : 'Estimated on-road price'} note="Updates as you type">
          {!car && (
            <div className="mb-6">
              <Field
                label="Price you could sell it for (optional)"
                inputMode="decimal"
                maxLength={14}
                {...form.bind('asking')}
              />
            </div>
          )}
          <p className="figures mb-6 text-3xl font-medium">{pkr(landed)}</p>
          {landed > 0 ? (
            <LandedSteps car={live} />
          ) : (
            <p className="text-muted text-sm">Enter a price to start the calculation.</p>
          )}
        </Panel>
      </div>

      {finding && (
        <Drawer
          title="Find duty and tax rates"
          note="AI reads published rate pages. You check the rates, then the server calculates."
          on_close={() => set_finding(false)}
        >
          <RateLookup amounts={amounts || null} on_use={use_rates} />
        </Drawer>
      )}
    </div>
  )
}

export default function ImportCostsPage() {
  const { data } = useStore()
  const [params, set_params] = useSearchParams()
  const mode = params.has('estimate') ? 'estimate' : 'stock'
  const asked = params.get('car')
  const cars = data.stock.filter(
    (item) => item.imported && (item.status !== 'Sold' || item.id === asked),
  )
  const local = find(data.stock, asked)?.imported === false
  const car = cars.find((item) => item.id === asked) ?? cars[0]

  return (
    <AppShell role="dealer">
      <PageHead title="Import costs">
        <Segmented
          label="Mode"
          value={mode}
          on_change={(value) => set_params(value === 'estimate' ? { estimate: 1 } : {})}
          options={[
            ['stock', 'Cars in stock'],
            ['estimate', 'Estimate before buying'],
          ]}
        />
      </PageHead>

      {mode === 'stock' && local && (
        <p className="text-loss mb-6 text-sm">
          That car is local, so it has no import costs. Showing an imported car instead.
        </p>
      )}
      {mode === 'stock' && car && (
        <div className="mb-10 max-w-md">
          <SelectField
            label="Imported car"
            value={car.id}
            onChange={(event) => set_params({ car: event.target.value })}
            options={cars.map((item) => [
              item.id,
              `${item.make} ${item.model} ${item.year}, ${item.code}`,
            ])}
          />
        </div>
      )}
      {mode === 'stock' && !car ? (
        <p className="text-muted text-sm">
          No imported cars in stock. Add one on the Inventory page first.
        </p>
      ) : (
        <CostForm
          key={mode === 'stock' ? car.id : 'estimate'}
          car={mode === 'stock' ? car : null}
        />
      )}
    </AppShell>
  )
}
