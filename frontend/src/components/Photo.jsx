import { useFileUrl } from '../lib/files.js'
import ConfirmButton from './ConfirmButton.jsx'

export default function Photo({ value, alt, on_remove }) {
  const url = useFileUrl(value)
  return (
    <figure>
      {url ? (
        <img src={url} alt={alt} className="border-line w-full rounded border object-cover" />
      ) : (
        <div className="bg-sunken aspect-[4/3] w-full rounded" />
      )}
      <figcaption className="mt-1 text-right">
        <ConfirmButton confirm="Click again to remove" on_confirm={on_remove}>
          Remove photo
        </ConfirmButton>
      </figcaption>
    </figure>
  )
}
