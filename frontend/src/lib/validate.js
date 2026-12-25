const email_pattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function email_error(value) {
  if (!value.trim()) return 'Enter your email address'
  if (!email_pattern.test(value.trim())) return 'Use a full address, like name@example.com'
  return undefined
}

export const password_rules = [
  ['12 characters or more', (value) => value.length >= 12],
  ['An upper and a lower case letter', (value) => /[a-z]/.test(value) && /[A-Z]/.test(value)],
  ['A number', (value) => /\d/.test(value)],
]

export const password_error = (value) =>
  password_rules.every(([, test]) => test(value)) ? undefined : 'Meet all three password rules'

// first invalid field
export function focus_error(form, errors) {
  const name = Object.keys(errors).find((key) => errors[key])
  if (name) form.elements[name]?.focus()
  return Boolean(name)
}

// numbers
export const to_number = (value) => {
  const text = String(value).replaceAll(',', '').trim()
  return /^\d+(\.\d{1,2})?$/.test(text) ? Number(text) : NaN
}

export function amount_error(value, { zero = false, max = 1e9 } = {}) {
  const amount = to_number(value)
  if (Number.isNaN(amount)) return 'Enter an amount in numbers, like 6500'
  if (!zero && amount === 0) return 'Enter an amount above 0'
  if (amount > max) return `Enter ${max.toLocaleString('en-US')} or less`
  return undefined
}

export function whole_error(value, max = 2000000) {
  if (!/^\d+$/.test(String(value).replaceAll(',', '').trim())) return 'Enter a whole number'
  return to_number(value) > max ? `Enter ${max.toLocaleString('en-US')} or less` : undefined
}

export const required = (value, message) => (String(value ?? '').trim() ? undefined : message)

// dates
export function past_date_error(value, today) {
  if (!value) return 'Choose a date'
  return value > today ? 'Choose today or an earlier date' : undefined
}
