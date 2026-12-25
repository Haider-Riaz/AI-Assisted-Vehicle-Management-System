import { useOutletContext } from 'react-router-dom'
import Button from '../components/Button.jsx'
import Notice from '../components/Notice.jsx'
import PasswordField from '../components/PasswordField.jsx'
import TextLink from '../components/TextLink.jsx'
import { post } from '../lib/api.js'
import { useEmailCode } from '../lib/useEmailCode.js'
import { useServerForm } from '../lib/useServerForm.js'

const check = (values) => ({
  password: values.password ? undefined : 'Enter your password',
})

const texts = {
  verify: {
    path: 'auth/verify/',
    title: 'Confirm your email',
    note: 'Enter the password you chose when you created the account.',
  },
  email: {
    path: 'auth/email/confirm/',
    title: 'Confirm your new email',
    note: 'Enter your password. From then on you sign in with this address.',
  },
}

export default function VerifyPage({ kind = 'verify' }) {
  const { path, title, note } = texts[kind]
  const { enter_app, leaving } = useOutletContext()
  const code = useEmailCode()
  const form = useServerForm({ password: '' }, check, async ({ password }) => {
    const { user } = await post(path, { code, password })
    enter_app(user)
  })

  return (
    <div className="settle">
      <h2 className="display text-3xl">{title}</h2>
      {code ? (
        <form onSubmit={form.submit} noValidate className="mt-6 space-y-6">
          <p className="text-muted text-sm leading-relaxed">{note}</p>
          <PasswordField
            label="Password"
            autoComplete="current-password"
            {...form.bind('password')}
          />
          <Notice>
            {form.failure?.status === 400 && form.failure.message.includes('wrong')
              ? 'The password is wrong'
              : form.failure?.message}
          </Notice>
          <Button type="submit" disabled={form.busy || leaving} className="w-full py-3">
            {leaving ? 'Opening your dashboard' : form.busy ? 'Confirming' : 'Confirm and sign in'}
          </Button>
        </form>
      ) : (
        <p className="mt-6">This link is not complete. Open it again from your email.</p>
      )}
      <p className="text-muted mt-6 text-sm">
        Not your password? <TextLink to="/forgot">Choose a new one</TextLink>
      </p>
    </div>
  )
}
