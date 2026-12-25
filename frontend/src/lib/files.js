import { useEffect, useState } from 'react'
import { api, api_blob } from './api.js'

const shown_types = ['image/jpeg', 'image/png', 'application/pdf']

// upload once, even when the form is sent again
export async function file_id(value) {
  if (!value) return null
  if (!value.id) {
    const body = new FormData()
    body.append('file', value.file, value.name)
    value.id = (await api('POST', 'files/', body)).id
  }
  return value.id
}

async function file_url(id) {
  const blob = await api_blob(`files/${id}/`)
  if (!shown_types.includes(blob.type)) throw new Error('This file cannot be shown')
  return URL.createObjectURL(blob)
}

// new tab, filled once the file arrives
export async function open_file(value) {
  const tab = window.open('', '_blank')
  try {
    const url = value.url ?? (await file_url(value.id))
    if (tab) tab.location = url
    if (!value.url) setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (error) {
    tab?.close()
    throw error
  }
}

export function useFileUrl(value) {
  const [url, set_url] = useState(null)
  const id = value?.type.startsWith('image/') && !value.url ? value.id : null

  useEffect(() => {
    set_url(null)
    if (!id) return
    let made
    let gone = false
    file_url(id)
      .then((next) => {
        made = next
        if (gone) URL.revokeObjectURL(next)
        else set_url(next)
      })
      .catch(() => {})
    return () => {
      gone = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [id])

  return value?.type.startsWith('image/') ? (value.url ?? url) : null
}
