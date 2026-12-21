import { describe, expect, it } from 'vitest'
import { toestandTekst, toestandUitAntwoord } from './gezondheid'

describe('toestandUitAntwoord', () => {
  it('is verbonden bij status 200 en ok: true', () => {
    expect(toestandUitAntwoord(200, { ok: true })).toBe('verbonden')
  })

  it('is fout bij een andere status', () => {
    expect(toestandUitAntwoord(503, { ok: true })).toBe('fout')
  })

  it('is fout bij een onverwachte body', () => {
    expect(toestandUitAntwoord(200, null)).toBe('fout')
    expect(toestandUitAntwoord(200, 'ok')).toBe('fout')
    expect(toestandUitAntwoord(200, { ok: 'ja' })).toBe('fout')
  })
})

describe('toestandTekst', () => {
  it('geeft voor elke toestand een volzin', () => {
    for (const t of ['laden', 'verbonden', 'fout'] as const) {
      expect(toestandTekst(t)).toMatch(/^[A-Z].+\.$/)
    }
  })
})
