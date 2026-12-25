import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

export default function Drawer({ title, note, on_close, children }) {
  const dialog_ref = useRef(null)

  useEffect(() => {
    if (!dialog_ref.current.open) dialog_ref.current.showModal()
  }, [])

  return (
    <dialog
      ref={dialog_ref}
      aria-label={title}
      onClose={on_close}
      onMouseDown={(event) => event.target === dialog_ref.current && dialog_ref.current.close()}
      className="border-line bg-surface text-ink ease-glide m-0 ml-auto h-dvh max-h-none w-full max-w-lg border-l transition-[translate] duration-500 backdrop:bg-[#0a121b]/50 starting:translate-x-full"
    >
      <div className="flex min-h-full flex-col">
        <header className="border-line bg-surface sticky top-0 z-10 flex items-start justify-between gap-4 border-b px-6 py-5">
          <div>
            <h2 className="display text-xl">{title}</h2>
            {note && <p className="text-muted mt-1 text-sm">{note}</p>}
          </div>
          <button
            type="button"
            onClick={() => dialog_ref.current.close()}
            aria-label="Close"
            className="text-muted hover:bg-sunken hover:text-ink grid size-9 shrink-0 place-items-center rounded"
          >
            <X className="size-4" />
          </button>
        </header>
        <div className="flex-1 px-6 py-6">{children}</div>
      </div>
    </dialog>
  )
}
