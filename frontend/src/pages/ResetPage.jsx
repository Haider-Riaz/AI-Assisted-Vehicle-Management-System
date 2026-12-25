import { useNavigate } from 'react-router-dom'
import Button from '../components/Button.jsx'
import Notice from '../components/Notice.jsx'
import PasswordField from '../components/PasswordField.jsx'
import PasswordRules from '../components/PasswordRules.jsx'
import TextLink from '../components/TextLink.jsx'
import { post } from '../lib/api.js'
import { useEmailCode } from '../lib/useEmailCode.js'
import { useServerForm } from '../lib/useServerForm.js'
import { password_error } from '../lib/validate.js'
import { useSession } from '../store/Session.jsx'

const check = (values) => ({ password: password_error(values.password) })

export default function ResetPage() {
  const navigate = useNavigate()
  const { set_user } = useSession()
  const code = useEmailCode()
  const form = useServerForm({ password: '' }, check, async ({ password }) => {
    await post('auth/reset/', { code, password })
    set_user(null)
    navigate('/login', {
      replace: true,
      state: { notice: 'Password changed. Sign in with the new one' },
    })
  })

  return (
    <div className="settle">
      <h2 className="display text-3xl">Choose a new password</h2>
      {code ? (
        <form onSubmit={form.submit} noValidate className="mt-6 space-y-6">
          <div>
            <PasswordField
              label="New password"
              autoComplete="new-password"
              {...form.bind('password')}
            />
            <PasswordRules value={form.values.password} />
          </div>
          <Notice>{form.failure?.message}</Notice>
          <Button type="submit" disabled={form.busy} className="w-full py-3">
            {form.busy ? 'Saving' : 'Save password'}
          </Button>
        </form>
      ) : (
        <p className="mt-6">This link is not complete. Open it again from your email.</p>
      )}
      <p className="mt-6 text-sm">
        <TextLink to="/forgot">Send a new link</TextLink>
      </p>
    </div>
  )
}
