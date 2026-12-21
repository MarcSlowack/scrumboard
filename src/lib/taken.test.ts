import { describe, expect, it } from 'vitest'
import {
  leesNieuweTaak,
  leesStatus,
  leesStatusWijziging,
  leesWijziging,
  MAX_TITEL,
  STATUSSEN,
} from './taken'

describe('leesStatus', () => {
  it.each(STATUSSEN)('accepteert %s', (status) => {
    expect(leesStatus(status)).toEqual({ ok: true, waarde: status })
  })

  it.each([['gedaan'], [''], [null], [3], ['TODO']])('weigert %j', (waarde) => {
    expect(leesStatus(waarde).ok).toBe(false)
  })
})

describe('leesNieuweTaak', () => {
  it('gebruikt backlog als standaardstatus en trimt de titel', () => {
    expect(leesNieuweTaak({ titel: '  Boodschappen ' })).toEqual({
      ok: true,
      waarde: { titel: 'Boodschappen', omschrijving: '', status: 'backlog' },
    })
  })

  it('weigert een lege of ontbrekende titel', () => {
    expect(leesNieuweTaak({ titel: '   ' }).ok).toBe(false)
    expect(leesNieuweTaak({}).ok).toBe(false)
    expect(leesNieuweTaak({ titel: 5 }).ok).toBe(false)
  })

  it('weigert een te lange titel', () => {
    expect(leesNieuweTaak({ titel: 'a'.repeat(MAX_TITEL + 1) }).ok).toBe(false)
  })

  it('weigert een ongeldige status en ongeldige vorm', () => {
    expect(leesNieuweTaak({ titel: 'x', status: 'klaar' }).ok).toBe(false)
    expect(leesNieuweTaak(null).ok).toBe(false)
    expect(leesNieuweTaak([]).ok).toBe(false)
  })
})

describe('leesWijziging', () => {
  it('neemt alleen de opgegeven velden over', () => {
    expect(leesWijziging({ omschrijving: 'meer', positie: 2 })).toEqual({
      ok: true,
      waarde: { omschrijving: 'meer', positie: 2 },
    })
  })

  it('weigert een lege titel, status, negatieve positie en lege wijziging', () => {
    expect(leesWijziging({ titel: '' }).ok).toBe(false)
    expect(leesWijziging({ status: 'done' }).ok).toBe(false)
    expect(leesWijziging({ positie: -1 }).ok).toBe(false)
    expect(leesWijziging({ positie: 1.5 }).ok).toBe(false)
    expect(leesWijziging({}).ok).toBe(false)
  })
})

describe('leesStatusWijziging', () => {
  it('leest status met optionele positie', () => {
    expect(leesStatusWijziging({ status: 'done' })).toEqual({
      ok: true,
      waarde: { status: 'done' },
    })
    expect(leesStatusWijziging({ status: 'toDo', positie: 0 })).toEqual({
      ok: true,
      waarde: { status: 'toDo', positie: 0 },
    })
  })

  it('weigert een ongeldige of ontbrekende status', () => {
    expect(leesStatusWijziging({ status: 'nope' }).ok).toBe(false)
    expect(leesStatusWijziging({}).ok).toBe(false)
  })
})
