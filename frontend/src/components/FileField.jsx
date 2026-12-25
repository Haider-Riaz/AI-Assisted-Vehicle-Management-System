import { useId, useState } from 'react'
import { Paperclip, X } from 'lucide-react'
import { file_error } from '../lib/validate.js'

export default function FileField({ label, value, on_change, error, images_only }) {
  const field_id = useId()
  const [problem, set_problem] = useState('')
  const [over, set_over] = useState(false)
  const note = problem || error

  async function choose(file) {
    if (!file) return
    const found = await file_error(file, images_only)
    set_problem(found ?? '')
    if (!found)
      on_change({ name: file.name, type: file.type, url: URL.createObjectURL(file), file })
  }

  return (
    <div>
      <p className="text-muted text-sm font-medium">{label}</p>
      {value ? (
        <div className="border-line mt-2 flex items-center justify-between gap-3 rounded border px-4 py-3 text-sm">
          <span className="truncate">{value.name}</span>
          <button
            type="button"
            aria-label={`Remove ${value.name}`}
            onClick={() => on_change(null)}
            className="text-muted hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <label
          htmlFor={field_id}
          onDragOver={(event) => {
            event.preventDefault()
            set_over(true)
          }}
          onDragLeave={() => set_over(false)}
          onDrop={(event) => {
            event.preventDefault()
            set_over(false)
            choose(event.dataTransfer.files[0])
          }}
          className={`has-focus-visible:outline-accent mt-2 flex cursor-pointer items-center gap-3 rounded border border-dashed px-4 py-4 text-sm transition-colors duration-300 has-focus-visible:outline-2 ${over ? 'border-accent bg-accent-soft' : note ? 'border-loss' : 'border-muted/50 hover:border-accent hover:bg-accent-soft/50'}`}
        >
          <Paperclip className="text-accent-ink size-4 shrink-0" />
          <span>
            Choose a file or drop it here
            <span className="text-muted block text-xs">
              {images_only ? 'JPG or PNG' : 'JPG, PNG or PDF'}, up to 5 MB
            </span>
          </span>
          <input
            id={field_id}
            type="file"
            accept={images_only ? 'image/jpeg,image/png' : 'image/jpeg,image/png,application/pdf'}
            className="sr-only"
            onChange={(event) => {
              choose(event.target.files[0])
              event.target.value = ''
            }}
          />
        </label>
      )}
      {note && <p className="text-loss mt-1.5 text-xs">{note}</p>}
    </div>
  )
}
