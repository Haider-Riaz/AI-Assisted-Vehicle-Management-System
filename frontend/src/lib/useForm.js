import { useState } from 'react'
import { focus_error } from './validate.js'

export function useForm(start, check) {
  const [values, set_values] = useState(start)
  const [errors, set_errors] = useState({})

  const set = (name, value) => {
    set_values((current) => ({ ...current, [name]: value }))
    set_errors((current) => ({ ...current, [name]: undefined }))
  }

  const bind = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (event) => set(name, event.target.value),
  })

  const submit = (on_valid) => (event) => {
    event.preventDefault()
    const found = check(values)
    set_errors(found)
    if (!focus_error(event.currentTarget, found)) on_valid(values)
  }

  return { values, errors, set_errors, set, bind, submit }
}
