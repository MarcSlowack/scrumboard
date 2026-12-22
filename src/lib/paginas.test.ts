import { describe, expect, it } from 'vitest'
import { tabDoel } from './paginas'

describe('tabDoel', () => {
  it('geeft de toegelaten tab en de nieuwe status', () => {
    expect(tabDoel('backlog')).toEqual({ pagina: 'board', status: 'toDo' })
    expect(tabDoel('toDo')).toEqual({ pagina: 'backlog', status: 'backlog' })
    expect(tabDoel('done')).toEqual({ pagina: 'archive', status: 'archive' })
  })

  it('staat geen tab toe voor de andere statussen', () => {
    expect(tabDoel('inProgress')).toBeNull()
    expect(tabDoel('onHold')).toBeNull()
    expect(tabDoel('archive')).toBeNull()
  })
})
