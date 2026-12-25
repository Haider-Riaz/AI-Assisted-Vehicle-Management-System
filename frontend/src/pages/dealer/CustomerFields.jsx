import Field from '../../components/Field.jsx'
import { email_error, required } from '../../lib/validate.js'

export const blank_customer = { name: '', phone: '', email: '', city: '' }

export const check_customer = (values) => ({
  name: required(values.name, 'Enter the customer’s name'),
  phone: /^\+?[\d\s-]{10,16}$/.test(values.phone.trim())
    ? undefined
    : 'Enter a phone number, like 0300 1234567',
  email: values.email.trim() ? email_error(values.email) : undefined,
})

export const clean_customer = ({ name, phone, email, city }) => ({ name, phone, email, city })

export default function CustomerFields({ form }) {
  return (
    <div className="grid grid-cols-2 gap-6">
      <Field label="Name" maxLength={80} {...form.bind('name')} />
      <Field label="Phone" type="tel" maxLength={16} {...form.bind('phone')} />
      <Field label="Email (optional)" type="email" maxLength={254} {...form.bind('email')} />
      <Field label="City (optional)" maxLength={60} {...form.bind('city')} />
    </div>
  )
}
