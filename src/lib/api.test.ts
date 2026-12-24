import { afterEach, describe, expect, it, vi } from 'vitest'
import { haalAlleTaken, SESSIE_VERLOPEN, verwijderTaak } from './api'
import { stubFetch } from '../test/fetch'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('verlopen sessie', () => {
  it('vraagt om opnieuw in te loggen bij een 401', async () => {
    stubFetch(() => Response.json({ fout: 'Not signed in.' }, { status: 401 }))
    await expect(haalAlleTaken()).rejects.toThrow(SESSIE_VERLOPEN)
  })

  it('vraagt om opnieuw in te loggen als Access doorstuurt naar het inlogscherm', async () => {
    stubFetch(() => ({ status: 0, type: 'opaqueredirect', ok: false }) as Response)
    await expect(haalAlleTaken()).rejects.toThrow(SESSIE_VERLOPEN)
    await expect(verwijderTaak(1)).rejects.toThrow(SESSIE_VERLOPEN)
  })

  it('meldt de melding in het Engels', () => {
    expect(SESSIE_VERLOPEN).toMatch(/log in again/i)
  })
})
