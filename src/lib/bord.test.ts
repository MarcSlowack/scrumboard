import { describe, expect, it } from 'vitest'
import { maakTaak } from '../test/fetch'
import { groepeer, verplaats, vind, wijzigingen } from './bord'

const taken = [
  maakTaak({ id: 1, status: 'toDo', positie: 0 }),
  maakTaak({ id: 2, status: 'toDo', positie: 1 }),
  maakTaak({ id: 3, status: 'toDo', positie: 2 }),
  maakTaak({ id: 4, status: 'done', positie: 0 }),
  maakTaak({ id: 5, status: 'backlog', positie: 0 }),
]
const ids = (lijst: { id: number }[]) => lijst.map((t) => t.id)

describe('groepeer', () => {
  it('verdeelt over kolommen, sorteert op positie en slaat andere statussen over', () => {
    const k = groepeer([...taken].reverse())
    expect(ids(k.toDo)).toEqual([1, 2, 3])
    expect(ids(k.done)).toEqual([4])
    expect(k.inProgress).toEqual([])
  })
})

describe('verplaats', () => {
  it('verplaatst binnen een kolom', () => {
    const k = verplaats(groepeer(taken), 1, 'toDo', 2)
    expect(ids(k.toDo)).toEqual([2, 3, 1])
    expect(k.toDo.map((t) => t.positie)).toEqual([0, 1, 2])
  })

  it('verplaatst naar een andere kolom en hernummert beide', () => {
    const k = verplaats(groepeer(taken), 2, 'done', 0)
    expect(ids(k.toDo)).toEqual([1, 3])
    expect(ids(k.done)).toEqual([2, 4])
    expect(k.done[0].status).toBe('done')
    expect(k.toDo.map((t) => t.positie)).toEqual([0, 1])
  })

  it('begrenst de index en negeert onbekende taken', () => {
    const start = groepeer(taken)
    expect(ids(verplaats(start, 1, 'onHold', 99).onHold)).toEqual([1])
    expect(verplaats(start, 99, 'onHold', 0)).toBe(start)
  })
})

describe('wijzigingen', () => {
  it('geeft alleen taken die veranderen', () => {
    const voor = groepeer(taken)
    const na = verplaats(voor, 3, 'inProgress', 0)
    expect(wijzigingen(voor, na)).toEqual([{ id: 3, status: 'inProgress', positie: 0 }])
  })

  it('geeft niets bij een onveranderde plek', () => {
    const voor = groepeer(taken)
    expect(wijzigingen(voor, verplaats(voor, 2, 'toDo', 1))).toEqual([])
  })

  it('geeft alle verschoven taken binnen een kolom', () => {
    const voor = groepeer(taken)
    const na = verplaats(voor, 3, 'toDo', 0)
    expect(wijzigingen(voor, na).map((w) => w.id)).toEqual([3, 1, 2])
  })
})

describe('vind', () => {
  it('geeft kolom en plek van een taak', () => {
    const k = groepeer(taken)
    expect(vind(k, 3)).toEqual({ status: 'toDo', index: 2 })
    expect(vind(k, 4)).toEqual({ status: 'done', index: 0 })
  })

  it('geeft null voor een taak die niet op het bord staat', () => {
    expect(vind(groepeer(taken), 5)).toBeNull()
  })
})
