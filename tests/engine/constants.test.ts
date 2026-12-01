import { describe, expect, it } from 'vitest'
import { atap } from '../../src/engine/atap/constants'
import { unverifiedConstants, type ConstantTable } from '../../src/engine/constant'
import { tariff } from '../../src/engine/tariff/constants'

const tables: [string, ConstantTable][] = [
  ['tariff', tariff],
  ['atap', atap],
]

describe.each(tables)('%s constants follow the rules', (name, table) => {
  it.each(Object.entries(table))('%s', (_key, c) => {
    expect(c.label).toBeTruthy()
    expect(c.unit).toBeTruthy()
    expect(c.source).toBeTruthy()
    if (c.verified) {
      // A verified constant must have a value and the date it took effect.
      expect(c.value).not.toBeNull()
      expect(c.effectiveFrom).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    } else {
      // An unverified constant must not carry a number someone could mistake for real,
      // and must say what to check.
      expect(c.value).toBeNull()
      expect(c.todo).toBeTruthy()
    }
  })

  it('reports unverified constants for the UI banner', () => {
    const list = unverifiedConstants(name, table)
    const expected = Object.values(table).filter((c) => !c.verified).length
    expect(list).toHaveLength(expected)
    for (const u of list) expect(u.id.startsWith(`${name}.`)).toBe(true)
  })
})
