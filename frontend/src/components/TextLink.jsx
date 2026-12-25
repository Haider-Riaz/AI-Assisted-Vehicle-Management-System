import { Link } from 'react-router-dom'

export default function TextLink({ className = '', ...rest }) {
  return (
    <Link
      className={`text-accent-ink font-semibold underline-offset-4 hover:underline ${className}`}
      {...rest}
    />
  )
}
