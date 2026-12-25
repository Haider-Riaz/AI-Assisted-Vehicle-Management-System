import { useState } from 'react'
import Button from '../components/Button.jsx'
import Field from '../components/Field.jsx'
import Notice from '../components/Notice.jsx'
import PasswordField from '../components/PasswordField.jsx'
import PasswordRules from '../components/PasswordRules.jsx'
import Segmented from '../components/Segmented.jsx'
import SentPage from './SentPage.jsx'
import TextLink from '../components/TextLink.jsx'
import { post } from '../lib/api.js'
import { useServerForm } from '../lib/useServerForm.js'
import { email_error, password_error, required } from '../lib/validate.js'

const start = { role: 'personal', showroom: '', name: '', email: '', password: '' }

const check = (values) => ({
  showroom:
    values.role === 'dealer' ? required(values.showroom, 'Enter your showroom name') : undefined,
  name: required(values.name, 'Enter your name'),
  email: email_error(values.email),
  password: password_error(values.password),
})

export default function SignupPage() {
  const [sent_to, set_sent_to] = useState(null)
  const form = useServerForm(start, check, async (values) => {
    await post('auth/signup/', values)
    set_sent_to(values.email.trim())
  })

  if (sent_to)
    return (
      <SentPage email={sent_to}>
        Open the link in it and enter your password to finish. It works for one hour.
      </SentPage>
    )

  return (
    <div className="settle">
      <h2 className="display text-3xl">Create an account</h2>
      <Segmented
        label="Account type"
        className="mt-6"
        value={form.values.role}
        on_change={(role) => form.set('role', role)}
        options={[
          ['personal', 'Personal owner'],
          ['dealer', 'Dealership'],
        ]}
      />

      <form onSubmit={form.submit} noValidate className="mt-6 space-y-5">
        {form.values.role === 'dealer' && (
          <div className="settle">
            <Field
              label="Showroom name"
              autoComplete="organization"
              maxLength={120}
              {...form.bind('showroom')}
            />
          </div>
        )}
        <Field label="Your name" autoComplete="name" maxLength={120} {...form.bind('name')} />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          maxLength={254}
          {...form.bind('email')}
        />
        <div>
          <PasswordField label="Password" autoComplete="new-password" {...form.bind('password')} />
          <PasswordRules value={form.values.password} />
        </div>
        <Notice>{form.failure?.message}</Notice>
        <Button type="submit" disabled={form.busy} className="w-full py-3">
          {form.busy ? 'Creating your account' : 'Create account'}
        </Button>
      </form>

      <p className="text-muted mt-6 text-sm">
        Already registered? <TextLink to="/login">Sign in</TextLink>
      </p>
    </div>
  )
}
