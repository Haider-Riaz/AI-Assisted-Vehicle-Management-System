import { useState } from 'react'
import Button from './Button.jsx'
import Notice from './Notice.jsx'
import { api } from '../lib/api.js'
import { useSession } from '../store/Session.jsx'

export function useConsent() {
  const { set_user } = useSession()
  const [failure, set_failure] = useState(null)
  const save = async (ai_consent) => {
    set_failure(null)
    try {
      set_user((await api('PATCH', 'auth/profile/', { ai_consent })).user)
    } catch (error) {
      set_failure(error.message)
    }
  }
  return { save, failure }
}

export default function AiNotice() {
  const { save, failure } = useConsent()
  return (
    <div className="settle space-y-4 text-sm leading-relaxed">
      <h3 className="text-base font-semibold">Before you ask</h3>
      <p>
        Your question and the records needed to answer it go to Google Gemini, a service outside
        apexfleet.ai. Google may use them to improve its products.
      </p>
      <p>
        Customer and supplier names, phone numbers, email addresses, number plates and chassis
        numbers are taken out first. Notes you typed are sent, so keep private details out of them.
      </p>
      <p className="text-muted">You can change your mind on your profile page.</p>
      <Notice>{failure}</Notice>
      <Button onClick={() => save(true)}>Agree and continue</Button>
    </div>
  )
}
