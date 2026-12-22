import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BEVER_PAUZE } from '../lib/beelden'
import type { Taak } from '../lib/taken'
import { maakTaak } from '../test/fetch'
import { TaakLijst } from './TaakLijst'

const toon = (taken: Taak[]) =>
  render(
    <TaakLijst
      stand={{ soort: 'klaar', taken }}
      leeg="Leeg."
      beeld={BEVER_PAUZE}
      onOpnieuw={() => {}}
    />,
  )

describe('TaakLijst', () => {
  it('toont tekst en illustratie als er geen taken zijn', () => {
    toon([])
    expect(screen.getByText('Leeg.')).toBeInTheDocument()
    expect(screen.getByRole('presentation')).toHaveAttribute('src', BEVER_PAUZE.src)
  })

  it('verbergt de illustratie zodra er taken zijn', () => {
    toon([maakTaak({ id: 1 })])
    expect(screen.queryByText('Leeg.')).not.toBeInTheDocument()
    expect(screen.queryByRole('presentation')).not.toBeInTheDocument()
  })
})
