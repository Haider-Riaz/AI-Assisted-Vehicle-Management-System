import { useState } from 'react'
import { Plus } from 'lucide-react'
import AppShell from '../../components/AppShell.jsx'
import Button from '../../components/Button.jsx'
import ConfirmButton from '../../components/ConfirmButton.jsx'
import Drawer from '../../components/Drawer.jsx'
import Field from '../../components/Field.jsx'
import FileField from '../../components/FileField.jsx'
import PageHead from '../../components/PageHead.jsx'
import CarFilter from '../../components/CarFilter.jsx'
import FileLink from '../../components/FileLink.jsx'
import Notice from '../../components/Notice.jsx'
import SelectField from '../../components/SelectField.jsx'
import { document_types } from '../../data/options.js'
import { days_between, today } from '../../lib/dates.js'
import { full_date, plural } from '../../lib/format.js'
import { file_id, useFileUrl } from '../../lib/files.js'
import { useServerForm } from '../../lib/useServerForm.js'
import { required } from '../../lib/validate.js'
import { car_name, find, matches } from '../../store/ledger.js'
import { useStore } from '../../store/Store.jsx'

function DocumentForm({ item, on_close }) {
  const { data, change } = useStore()
  const form = useServerForm(
    item
      ? {
          ...item,
          car: item.car ?? '',
          issued: item.issued ?? '',
          expires: item.expires ?? '',
          remind: false,
        }
      : {
          title: '',
          type: 'Insurance',
          car: '',
          issued: '',
          expires: '',
          file: null,
          remind: true,
        },
    (values) => ({
      title: required(values.title, 'Name the document'),
      file: values.file ? undefined : 'Choose a file to upload',
      issued:
        values.issued && values.issued > today ? 'Choose today or an earlier date' : undefined,
      expires:
        values.expires && values.issued && values.expires <= values.issued
          ? 'Expiry must be after the issue date'
          : undefined,
    }),
    async (values) => {
      const remind = Boolean(can_remind && values.remind)
      await change(
        item ? 'PATCH' : 'POST',
        item ? `documents/${item.id}/` : 'documents/',
        {
          title: values.title,
          type: values.type,
          car: values.car || null,
          issued: values.issued || null,
          expires: values.expires || null,
          file: await file_id(values.file),
          remind,
        },
        item ? 'Document updated' : remind ? 'Document saved and reminder set' : 'Document saved',
      )
      on_close()
    },
  )
  const { values } = form
  const can_remind = !item && values.expires > today && values.car
  const picture = useFileUrl(values.file)

  const remove = () =>
    form.run(async () => {
      await change('DELETE', `documents/${item.id}/`, undefined, 'Document deleted')
      on_close()
    })

  return (
    <Drawer title={item ? item.title : 'Add a document'} on_close={on_close}>
      <form noValidate onSubmit={form.submit} className="space-y-6">
        {picture && (
          <img
            src={picture}
            alt={values.title || 'Document preview'}
            className="border-line max-h-72 w-full rounded border object-contain"
          />
        )}
        {values.file && <FileLink value={values.file}>Open file in a new tab</FileLink>}
        <FileField
          label="File"
          value={values.file}
          error={form.errors.file}
          on_change={(file) => form.set('file', file)}
        />
        <Field label="Document name" maxLength={80} {...form.bind('title')} />
        <div className="grid grid-cols-2 gap-6">
          <SelectField label="Type" options={document_types} {...form.bind('type')} />
          <SelectField
            label="Car"
            blank="Not for one car"
            options={data.cars.map((car) => [car.id, car_name(car)])}
            {...form.bind('car')}
          />
          <Field label="Issued on" type="date" max={today} {...form.bind('issued')} />
          <Field label="Expires on" type="date" {...form.bind('expires')} />
        </div>
        {can_remind && (
          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={values.remind}
              onChange={(event) => form.set('remind', event.target.checked)}
              className="accent-accent size-4"
            />
            Remind me 30 days before it expires
          </label>
        )}
        <Notice>{form.failure?.message}</Notice>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Button type="submit" disabled={form.busy}>
            {form.busy ? 'Saving' : 'Save document'}
          </Button>
          {item && (
            <ConfirmButton confirm="Click again to delete" on_confirm={remove}>
              Delete
            </ConfirmButton>
          )}
        </div>
      </form>
    </Drawer>
  )
}

// validity
function Validity({ item, index }) {
  if (!item.expires) return <p className="text-muted text-sm">Does not expire</p>
  const left = days_between(today, item.expires)
  const start = item.issued || today
  const used = Math.min(
    1,
    Math.max(0, days_between(start, today) / Math.max(1, days_between(start, item.expires))),
  )
  const late = left < 0

  return (
    <div>
      <div className="flex justify-between gap-4 text-sm">
        <span
          className={
            late ? 'text-loss font-semibold' : left <= 45 ? 'text-accent-ink font-semibold' : ''
          }
        >
          {late ? `Expired ${plural(-left, 'day')} ago` : `${plural(left, 'day')} left`}
        </span>
        <span className="figures text-muted">{full_date(item.expires)}</span>
      </div>
      <div className="bg-sunken mt-2 h-1.5">
        <span
          className={`extend block h-full ${late ? 'bg-loss' : 'bg-accent'}`}
          style={{ width: `${used * 100}%`, animationDelay: `${index * 110}ms` }}
        />
      </div>
    </div>
  )
}

export default function DocumentsPage() {
  const { data } = useStore()
  const [search, set_search] = useState('')
  const [car, set_car] = useState('')
  const [editing, set_editing] = useState(null)
  const rows = data.documents
    .filter((item) => !car || item.car === car)
    .filter((item) => matches(search, item.title, item.type))
    .sort((a, b) => (a.expires ?? '9999').localeCompare(b.expires ?? '9999'))
  const expired = data.documents.filter((item) => item.expires && item.expires < today).length

  return (
    <AppShell role="personal" search={search} on_search={set_search} search_label="Find a document">
      <PageHead
        title="Documents"
        note={
          expired
            ? `${plural(expired, 'document has', 'documents have')} expired`
            : data.documents.length
              ? 'Everything is in date'
              : undefined
        }
      >
        <CarFilter
          cars={data.cars.filter((item) => !item.archived)}
          value={car}
          on_change={set_car}
        />
        <Button onClick={() => set_editing('new')}>
          <Plus className="size-4" /> Add document
        </Button>
      </PageHead>

      <ul className="divide-line border-ink divide-y border-t">
        {rows.map((item, i) => (
          <li
            key={item.id}
            className="settle grid items-center gap-x-10 gap-y-4 py-5 md:grid-cols-[1fr_20rem_5rem]"
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div>
              <p className="font-semibold">{item.title}</p>
              <p className="text-muted mt-0.5 text-sm">
                {[item.type, car_name(find(data.cars, item.car))].filter(Boolean).join(', ')}
              </p>
            </div>
            <Validity item={item} index={i} />
            <Button
              variant="outline"
              className="px-3 py-2"
              aria-label={`Open ${item.title}`}
              onClick={() => set_editing(find(data.documents, item.id))}
            >
              Open
            </Button>
          </li>
        ))}
      </ul>
      {rows.length === 0 && (
        <p className="text-muted py-8 text-sm">
          {data.documents.length
            ? 'No documents match. Change the car or your search.'
            : 'No documents yet. Add an insurance policy or registration book.'}
        </p>
      )}

      {editing && (
        <DocumentForm
          item={editing === 'new' ? null : editing}
          on_close={() => set_editing(null)}
        />
      )}
    </AppShell>
  )
}
