import Button from './Button.jsx'

export default function Failure({ message, on_retry }) {
  return (
    <main className="mx-auto grid min-h-svh max-w-sm content-center gap-6 px-6" role="alert">
      <p className="text-lg">{message}</p>
      <Button onClick={on_retry} className="justify-self-start">
        Try again
      </Button>
    </main>
  )
}
