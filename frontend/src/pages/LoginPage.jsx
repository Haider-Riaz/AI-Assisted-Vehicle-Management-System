import { useState } from 'react'
import { useLocation, useOutletContext } from 'react-router-dom'
import Button from '../components/Button.jsx'
import Field from '../components/Field.jsx'
import Notice from '../components/Notice.jsx'
import PasswordField from '../components/PasswordField.jsx'
import TextLink from '../components/TextLink.jsx'
import { post } from '../lib/api.js'
import { useServerForm } from '../lib/useServerForm.js'
import { email_error } from '../lib/validate.js'

const check = (values) => ({
  email: email_error(values.email),
  password: values.password ? undefined : 'Enter your password',
})

export default function LoginPage() {
  const { enter_app, leaving } = useOutletContext()
  const { state } = useLocation()
  const [resent, set_resent] = useState(null)
  const form = useServerForm({ email: '', password: '' }, check, async (values) => {
    set_resent(null)
    const { user } = await post('auth/login/', values)
    enter_app(user)
  })

  async function resend() {
    try {
      await post('auth/resend/', { email: form.values.email })
      set_resent('Link sent. Check your email')
    } catch (error) {
      set_resent(error.message)
    }
  }

  return (
    <div className="settle">
      <h2 className="display text-3xl">Sign in</h2>

      <form onSubmit={form.submit} noValidate className="mt-8 space-y-6">
        {!form.failure && <Notice tone="info">{state?.notice}</Notice>}
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          maxLength={254}
          {...form.bind('email')}
        />
        <div>
          <PasswordField
            label="Password"
            autoComplete="current-password"
            {...form.bind('password')}
          />
          <p className="mt-3 text-right text-sm">
            <TextLink to="/forgot">Forgot your password?</TextLink>
          </p>
        </div>
        <Notice>{form.failure?.message}</Notice>
        {form.failure?.code === 'unverified' && (
          <div className="space-y-3">
            <Button type="button" variant="outline" onClick={resend}>
              Send the link again
            </Button>
            <Notice tone="info">{resent}</Notice>
          </div>
        )}
        <Button type="submit" disabled={form.busy || leaving} className="w-full py-3">
          {leaving ? 'Opening your dashboard' : form.busy ? 'Signing in' : 'Sign in'}
        </Button>
      </form>

      <p className="text-muted mt-6 text-sm">
        No account yet? <TextLink to="/signup">Create one</TextLink>
      </p>
    </div>
  )
}
