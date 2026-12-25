import { useEffect } from 'react'

export default function Toast({ notice, on_close }) {
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(on_close, 6000)
    return () => clearTimeout(timer)
  }, [notice, on_close])

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 print:hidden"
    >
      {notice && (
        <div className="settle bg-ink text-canvas pointer-events-auto flex items-center gap-5 rounded px-5 py-3 text-sm">
          {notice.message}
          {notice.undo && (
            <button
              type="button"
              className="font-semibold underline underline-offset-4"
              onClick={() => {
                on_close()
                notice.undo()
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  )
}
