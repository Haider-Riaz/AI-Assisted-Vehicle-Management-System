import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useConsent } from '../components/AiNotice.jsx'
import AppShell from '../components/AppShell.jsx'
import Button from '../components/Button.jsx'
import Facts from '../components/Facts.jsx'
import Field from '../components/Field.jsx'
import Notice from '../components/Notice.jsx'
import PageHead from '../components/PageHead.jsx'
import Panel from '../components/Panel.jsx'
import PasswordField from '../components/PasswordField.jsx'
import { profiles } from '../data/users.js'
import { api, post } from '../lib/api.js'
import { full_date } from '../lib/format.js'
import { is_installed, useInstall } from '../lib/install.js'
import { useServerForm } from '../lib/useServerForm.js'
import { email_error, required } from '../lib/validate.js'
import { useSession } from '../store/Session.jsx'

// name and showroom
function DetailsForm({ role }) {
  const { user, set_user } = useSession()
  const [saved, set_saved] = useState(false)
  const is_dealer = role === 'dealer'
  const start = is_dealer ? { showroom: user.showroom, name: user.name } : { name: user.name }
  const form = useServerForm(
    start,
    (values) => ({
      showroom: is_dealer ? required(values.showroom, 'Enter your showroom name') : undefined,
      name: required(values.name, 'Enter your name'),
    }),
    async (values) => {
      set_saved(false)
      set_user((await api('PATCH', 'auth/profile/', values)).user)
      set_saved(true)
    },
  )
  const changed = Object.keys(start).some((key) => form.values[key].trim() !== user[key])

  return (
    <form onSubmit={form.submit} noValidate className="max-w-md space-y-5">
      {is_dealer && (
        <Field
          label="Showroom name"
          autoComplete="organization"
          maxLength={120}
          {...form.bind('showroom')}
        />
      )}
      <Field label="Your name" autoComplete="name" maxLength={120} {...form.bind('name')} />
      <Notice>{form.failure?.message}</Notice>
      {saved && !changed && <Notice tone="info">Details saved</Notice>}
      <Button type="submit" disabled={form.busy || !changed}>
        {form.busy ? 'Saving' : 'Save details'}
      </Button>
    </form>
  )
}

// email
function EmailForm() {
  const { user, set_user } = useSession()
  const [open, set_open] = useState(false)
  const form = useServerForm(
    { email: '', password: '' },
    (values) => ({
      email: email_error(values.email),
      password: values.password ? undefined : 'Enter your current password',
    }),
    async (values) => {
      set_user((await post('auth/email/', values)).user)
      form.set('email', '')
      form.set('password', '')
      set_open(false)
    },
  )

  return (
    <div className="max-w-md space-y-5">
      <p className="font-medium break-all">{user.email}</p>
      {user.new_email && (
        <Notice tone="info">
          We sent a link to <strong className="break-all">{user.new_email}</strong>. Your email
          changes when you open it. The link works for one hour.
        </Notice>
      )}
      {open ? (
        <form onSubmit={form.submit} noValidate className="settle space-y-5">
          <Field
            label="New email"
            type="email"
            autoComplete="email"
            maxLength={254}
            {...form.bind('email')}
          />
          <PasswordField
            label="Current password"
            autoComplete="current-password"
            {...form.bind('password')}
          />
          <Notice>{form.failure?.message}</Notice>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={form.busy}>
              {form.busy ? 'Sending' : 'Send link'}
            </Button>
            <Button type="button" variant="outline" onClick={() => set_open(false)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button variant="outline" onClick={() => set_open(true)}>
          Change email
        </Button>
      )}
    </div>
  )
}

// password
function PasswordLink() {
  const { user } = useSession()
  const [sent, set_sent] = useState(false)
  const form = useServerForm(
    {},
    () => ({}),
    async () => {
      await post('auth/forgot/', { email: user.email })
      set_sent(true)
    },
  )

  return (
    <form onSubmit={form.submit} className="max-w-md space-y-5">
      <p className="text-muted text-sm leading-relaxed">
        We send a link to your email. After you choose a new password, you are signed out on every
        device.
      </p>
      <Notice>{form.failure?.message}</Notice>
      {sent && !form.failure && (
        <Notice tone="info">Link sent to {user.email}. It works once, for one hour</Notice>
      )}
      <Button type="submit" variant="outline" disabled={form.busy}>
        {form.busy ? 'Sending' : sent ? 'Send it again' : 'Send password link'}
      </Button>
    </form>
  )
}

// second profile
function OtherProfile({ role }) {
  const navigate = useNavigate()
  const { user, set_user, switch_role } = useSession()
  const [open, set_open] = useState(false)
  const other = role === 'dealer' ? 'personal' : 'dealer'
  const held = user.roles.includes(other)
  const asks = !held && other === 'dealer'
  const form = useServerForm(
    { showroom: '' },
    (values) => ({
      showroom: asks ? required(values.showroom, 'Enter your showroom name') : undefined,
    }),
    async ({ showroom }) => {
      if (held) await switch_role(other)
      else set_user((await post('auth/roles/', { role: other, showroom })).user)
      navigate(profiles[other].home)
    },
  )
  const kind = profiles[other].kind.toLowerCase()

  return (
    <form onSubmit={form.submit} noValidate className="max-w-md space-y-5">
      <p className="text-muted text-sm leading-relaxed">
        {held
          ? `This account also has a ${kind} profile. Its records are kept apart from these.`
          : `Use the same email and password for a ${kind} profile. Its records are kept apart from these.`}
      </p>
      {asks && open && (
        <div className="settle">
          <Field
            label="Showroom name"
            autoComplete="organization"
            maxLength={120}
            {...form.bind('showroom')}
          />
        </div>
      )}
      <Notice>{form.failure?.message}</Notice>
      {asks && !open ? (
        <Button type="button" variant="outline" onClick={() => set_open(true)}>
          Add a {kind} profile
        </Button>
      ) : (
        <Button type="submit" variant={asks ? 'primary' : 'outline'} disabled={form.busy}>
          {held ? `Switch to ${kind}` : `Add a ${kind} profile`}
        </Button>
      )}
    </form>
  )
}

// ai
function AiChoice() {
  const { user } = useSession()
  const { save, failure } = useConsent()

  return (
    <div className="max-w-md space-y-5">
      <p className="text-muted text-sm leading-relaxed">
        {user.ai_consent
          ? 'You agreed that questions and the records behind them go to Google Gemini, without names, phone numbers, emails, plates or chassis numbers.'
          : 'The assistant is off. Open it to read the notice and turn it on.'}
      </p>
      <Notice>{failure}</Notice>
      {user.ai_consent && (
        <Button variant="outline" onClick={() => save(false)}>
          Turn off the assistant
        </Button>
      )}
    </div>
  )
}

// installed app
function InstallChoice() {
  const install = useInstall()
  return (
    <div className="max-w-md space-y-5">
      <p className="text-muted text-sm leading-relaxed">
        {install
          ? 'Open apexfleet.ai from your desktop or home screen, in its own window.'
          : 'In your browser’s menu, choose Install app. On an iPhone, choose Share, then Add to Home Screen.'}
      </p>
      {install && (
        <Button variant="outline" onClick={install}>
          Install the app
        </Button>
      )}
    </div>
  )
}

export default function ProfilePage({ role }) {
  const { user } = useSession()
  const joined = new Date(user.joined_at).toLocaleDateString('en-CA')

  return (
    <AppShell role={role}>
      <PageHead title={role === 'dealer' ? 'Dealership profile' : 'User profile'} />
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2">
        <Panel title="Details">
          <DetailsForm role={role} />
          <div className="mt-8 max-w-md">
            <Facts
              items={[
                ['Account type', user.roles.map((key) => profiles[key].kind).join(' and ')],
                ['Joined', full_date(joined)],
              ]}
            />
          </div>
        </Panel>
        <Panel title="Email">
          <EmailForm />
        </Panel>
        <Panel title="Password">
          <PasswordLink />
        </Panel>
        <Panel title={role === 'dealer' ? 'Personal owner profile' : 'Dealership profile'}>
          <OtherProfile role={role} />
        </Panel>
        <Panel title="AI assistant">
          <AiChoice />
        </Panel>
        {!is_installed() && (
          <Panel title="App on this device">
            <InstallChoice />
          </Panel>
        )}
      </div>
    </AppShell>
  )
}
