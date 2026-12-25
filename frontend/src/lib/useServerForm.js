import { useState } from 'react'
import { useForm } from './useForm.js'

export function useServerForm(start, check, action) {
  const form = useForm(start, check)
  const [busy, set_busy] = useState(false)
  const [failure, set_failure] = useState(null)

  async function run(work) {
    if (busy) return
    set_busy(true)
    set_failure(null)
    try {
      await work()
    } catch (error) {
      form.set_errors(error.fields ?? {})
      set_failure(error)
    } finally {
      set_busy(false)
    }
  }

  const submit = form.submit((values) => run(() => action(values)))

  return { ...form, submit, run, busy, failure }
}
