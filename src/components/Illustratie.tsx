import type { Beeld } from '../lib/beelden'

interface Props {
  beeld: Beeld
  className: string
}

/** Een versierende illustratie. De betekenis staat altijd in de tekst ernaast, dus alt is leeg. */
export function Illustratie({ beeld, className }: Props) {
  return (
    <img
      className={className}
      src={beeld.src}
      width={beeld.breedte}
      height={beeld.hoogte}
      alt=""
      loading="lazy"
    />
  )
}
