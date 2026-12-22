import { describe, expect, it } from 'vitest'
import bron from '../index.css?raw'

const css = bron.replace(/\/\*[\s\S]*?\*\//g, '')

/** De eigenschappen in de regel met precies deze selector. */
function eigenschappen(selector: string): string[] {
  const regel = css.split('}').find((deel) => deel.split('{')[0]?.trim() === selector)
  if (!regel) throw new Error(`Regel niet gevonden: ${selector}`)
  return (regel.split('{')[1] ?? '')
    .split(';')
    .map((p) => p.split(':')[0]?.trim() ?? '')
    .filter(Boolean)
}

const MAAT =
  /^(width|height|min-|max-|padding|margin|border-width|border-top-width|font|line-height|transform|display|position|top|left|right|bottom|letter-spacing|scale|zoom)/

describe('slepen over tabs en kolommen', () => {
  // jsdom heeft geen opmaak, dus we controleren dat de sleepstijlen geen maat of plek raken.
  it.each(['.tab-doel', '.tab-erboven', '.bord.sleept .kolom'])(
    '%s verandert alleen kleur en randstijl',
    (selector) => {
      expect(eigenschappen(selector).filter((p) => MAAT.test(p))).toEqual([])
    },
  )

  it('toont "Drop here" zwevend, zodat de tab niet groter wordt', () => {
    expect(eigenschappen('.tab-plek')).toContain('position')
  })
})
