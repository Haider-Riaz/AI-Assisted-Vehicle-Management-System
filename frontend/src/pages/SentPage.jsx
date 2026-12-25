import TextLink from '../components/TextLink.jsx'

export default function SentPage({ email, children }) {
  return (
    <div className="settle" role="status">
      <h2 className="display text-3xl">Check your email</h2>
      <p className="mt-6 leading-relaxed">
        We sent a message to <strong className="break-all">{email}</strong>. {children}
      </p>
      <p className="text-muted mt-4 text-sm leading-relaxed">
        Nothing there after a few minutes? Look in your spam folder.
      </p>
      <p className="mt-8 text-sm">
        <TextLink to="/login">Back to sign in</TextLink>
      </p>
    </div>
  )
}
