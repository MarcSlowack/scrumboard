import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { BEVER_PAUZE } from '../lib/beelden'
import { Illustratie } from './Illustratie'

describe('Illustratie', () => {
  it('is versiering met vaste afmetingen', () => {
    render(<Illustratie beeld={BEVER_PAUZE} className="leeg-beeld" />)
    const img = screen.getByRole('presentation')
    expect(img).toHaveAttribute('alt', '')
    expect(img).toHaveAttribute('width', '560')
    expect(img).toHaveAttribute('height', '576')
  })
})
