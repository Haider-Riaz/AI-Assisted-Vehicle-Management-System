import { useState } from 'react'
import Button from '../components/Button.jsx'
import Notice from '../components/Notice.jsx'
import { useSession } from '../store/Session.jsx'

// signed-in page, until the dashboards are added
export default function StartPage({ role }) {
  const { user, sign_out } = useSession()
  const [failure, set_failure] = useState(null)
  const is_dealer = role === 'dealer'

  return (
    <main className="mx-auto grid min-h-svh max-w-md content-center gap-6 px-6">
      <h1 className="display text-3xl">{is_dealer ? user.showroom : user.name}</h1>
      <p className="text-muted">
        You are signed in as {user.email}, with a {is_dealer ? 'dealership' : 'personal owner'}{' '}
        profile.
      </p>
      <Notice>{failure}</Notice>
      <Button
        className="justify-self-start"
        onClick={() => sign_out().catch((error) => set_failure(error.message))}
      >
        Sign out
      </Button>
    </main>
  )
}
