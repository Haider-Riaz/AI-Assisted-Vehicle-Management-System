import AppShell from '../components/AppShell.jsx'
import Facts from '../components/Facts.jsx'
import PageHead from '../components/PageHead.jsx'
import Panel from '../components/Panel.jsx'
import { profiles } from '../data/users.js'
import { useSession } from '../store/Session.jsx'

// signed-in page, until the dealership dashboard is added
export default function StartPage({ role }) {
  const { user } = useSession()

  return (
    <AppShell role={role}>
      <PageHead title="Dashboard" />
      <Panel title="Your account" className="max-w-md">
        <Facts
          items={[
            ['Name', user.name],
            ['Email', user.email],
            ['Account type', profiles[role].kind],
          ]}
        />
      </Panel>
    </AppShell>
  )
}
