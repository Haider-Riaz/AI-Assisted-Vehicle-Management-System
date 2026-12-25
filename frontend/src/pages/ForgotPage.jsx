import { useState } from 'react'
import Button from '../components/Button.jsx'
import Field from '../components/Field.jsx'
import Notice from '../components/Notice.jsx'
import SentPage from './SentPage.jsx'
import TextLink from '../components/TextLink.jsx'
import { post } from '../lib/api.js'
import { useServerForm } from '../lib/useServerForm.js'
import { email_error } from '../lib/validate.js'

const check = (values) => ({ email: email_error(values.email) })

export default function ForgotPage() {
  const [sent_to, set_sent_to] = useState(null)
  const form = useServerForm({ email: '' }, check, async (values) => {
    await post('auth/forgot/', values)
    set_sent_to(values.email.trim())
  })

  if (sent_to)
    return (
      <SentPage email={sent_to}>
        If that address has an account, the link in it lets you choose a new password.
      </SentPage>
    )

  return (
    <div className="settle">
      <h2 className="display text-3xl">Forgot your password?</h2>
      <form onSubmit={form.submit} noValidate className="mt-6 space-y-6">
        <p className="text-muted text-sm leading-relaxed">
          Enter your email address and we will send you a link to choose a new one.
        </p>
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          maxLength={254}
          {...form.bind('email')}
        />
        <Notice>{form.failure?.message}</Notice>
        <Button type="submit" disabled={form.busy} className="w-full py-3">
          {form.busy ? 'Sending' : 'Send link'}
        </Button>
      </form>
      <p className="mt-6 text-sm">
        <TextLink to="/login">Back to sign in</TextLink>
      </p>
    </div>
  )
}
