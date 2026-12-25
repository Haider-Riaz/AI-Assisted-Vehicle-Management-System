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

export const required = (value, message) => (String(value ?? '').trim() ? undefined : message)
