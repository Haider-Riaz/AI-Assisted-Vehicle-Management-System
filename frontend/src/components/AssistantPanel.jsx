import { useEffect, useRef, useState } from 'react'
import { ArrowUp, X } from 'lucide-react'
import AiNotice from './AiNotice.jsx'
import { post } from '../lib/api.js'
import { questions } from '../store/answers.js'
import { useSession } from '../store/Session.jsx'

function Answer({ message }) {
  const { text, sources = [], more_sources, missing, unchecked } = message
  return (
    <div className="settle border-accent mr-6 border-l-2 pl-4 text-sm leading-relaxed">
      <p className="whitespace-pre-line">{text}</p>
      {missing && <p className="text-muted mt-2">Missing: {missing}</p>}
      {unchecked && (
        <p className="text-loss mt-2 text-xs">
          A figure here was not found in your records as written. Check it on the page.
        </p>
      )}
      {sources.length > 0 && (
        <div className="text-muted mt-3 text-xs">
          <p>From your records</p>
          <ul className="mt-1 space-y-0.5">
            {sources.map((source) => (
              <li key={source}>{source}</li>
            ))}
            {more_sources > 0 && <li>and {more_sources} more</li>}
          </ul>
        </div>
      )}
    </div>
  )
}

export default function AssistantPanel({ open, on_close, role }) {
  const { user } = useSession()
  const dialog_ref = useRef(null)
  const end_ref = useRef(null)
  const [messages, set_messages] = useState([])
  const [draft, set_draft] = useState('')
  const [waiting, set_waiting] = useState(false)

  useEffect(() => {
    if (open) dialog_ref.current.showModal()
    else dialog_ref.current.close()
  }, [open])

  useEffect(() => {
    end_ref.current?.scrollIntoView({ block: 'nearest' })
  }, [messages, waiting])

  // ask
  async function ask(question) {
    const text = question.trim()
    if (!text || waiting) return
    const history = messages
      .filter((item) => !item.failed)
      .slice(-6)
      .map((item) => ({ who: item.mine ? 'user' : 'assistant', text: item.text.slice(0, 2000) }))
    set_messages((current) => [...current, { mine: true, text }])
    set_draft('')
    set_waiting(true)
    try {
      const { answer, ...rest } = await post('assistant/', { role, question: text, history })
      set_messages((current) => [...current, { text: answer, ...rest }])
    } catch (error) {
      set_messages((current) => [
        ...current.with(-1, { mine: true, text, failed: true }),
        { text: error.message, failed: true },
      ])
      set_draft(text)
    } finally {
      set_waiting(false)
    }
  }

  return (
    <dialog
      ref={dialog_ref}
      aria-label="Ask about your records"
      onClose={on_close}
      onClick={(event) => event.target === dialog_ref.current && on_close()}
      className="border-line bg-surface text-ink ease-glide m-0 ml-auto h-dvh max-h-none w-full max-w-md translate-x-full border-l transition-[translate,display,overlay] transition-discrete duration-500 backdrop:bg-[#0a121b]/50 open:translate-x-0 starting:open:translate-x-full"
    >
      <div className="flex h-full flex-col">
        <header className="border-line flex items-start justify-between gap-4 border-b px-6 py-5">
          <div>
            <h2 className="display text-xl">Ask your records</h2>
            <p className="text-muted mt-1 text-sm">It reads your data and never changes it.</p>
          </div>
          <button
            type="button"
            onClick={on_close}
            aria-label="Close"
            className="text-muted hover:bg-sunken hover:text-ink grid size-9 place-items-center rounded"
          >
            <X className="size-4" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-6" aria-live="polite">
          {!user.ai_consent && <AiNotice />}
          {messages.map((message, i) =>
            message.mine ? (
              <p
                key={i}
                className="settle bg-accent-soft ml-10 rounded px-4 py-2.5 text-sm leading-relaxed"
              >
                {message.text}
              </p>
            ) : message.failed ? (
              <p
                key={i}
                role="alert"
                className="settle border-loss text-loss mr-6 border-l-2 pl-4 text-sm"
              >
                {message.text}
              </p>
            ) : (
              <Answer key={i} message={message} />
            ),
          )}
          {waiting && (
            <p className="blink border-accent text-muted mr-6 border-l-2 pl-4 text-sm">
              Checking your records
            </p>
          )}
          {user.ai_consent && (
            <div className="divide-line border-line divide-y border-y">
              {questions[role].map((question) => (
                <button
                  key={question}
                  type="button"
                  disabled={waiting}
                  onClick={() => ask(question)}
                  className="text-muted ease-glide hover:text-ink block w-full py-3 text-left text-sm transition-[padding,color] duration-300 hover:pl-2"
                >
                  {question}
                </button>
              ))}
            </div>
          )}
          <div ref={end_ref} />
        </div>

        {user.ai_consent && (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              ask(draft)
            }}
            className="border-line border-t px-6 py-4"
          >
            <div className="flex items-center gap-3">
              <input
                aria-label="Your question"
                placeholder="Type a question"
                value={draft}
                maxLength={500}
                onChange={(event) => set_draft(event.target.value)}
                className="border-line placeholder:text-muted focus:border-accent min-w-0 flex-1 border-b bg-transparent py-2 text-sm transition-colors outline-none"
              />
              <button
                type="submit"
                aria-label="Ask"
                disabled={!draft.trim() || waiting}
                className="bg-button text-button-ink grid size-9 place-items-center rounded transition-opacity disabled:opacity-40"
              >
                <ArrowUp className="size-4" />
              </button>
            </div>
            <p className="text-muted mt-2 text-xs">AI can be wrong. Check important figures.</p>
          </form>
        )}
      </div>
    </dialog>
  )
}
