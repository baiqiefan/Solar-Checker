/**
 * The shape of every tariff / scheme number in the engine. See PROJECT.md "Rules for constants".
 * Never invent a value: if it hasn't been checked on an official page, it is `null` and
 * `verified: false`, with a `todo` saying exactly what to check.
 */
import type { UnverifiedConstant } from '../lib/types'

export interface Constant<T = number> {
  label: string
  value: T | null
  unit: string
  /** The official page/document the value comes from (or must be checked against). */
  source: string
  /** ISO date the value took effect, e.g. "2025-07-01"; null until verified. */
  effectiveFrom: string | null
  verified: boolean
  /** What exactly to check, while unverified. */
  todo?: string
}

export type ConstantTable = Record<string, Constant<unknown>>

/** Constants that are not verified yet, in the shape the UI banner uses. */
export function unverifiedConstants(prefix: string, table: ConstantTable): UnverifiedConstant[] {
  return Object.entries(table)
    .filter(([, c]) => !c.verified)
    .map(([key, c]) => ({ id: `${prefix}.${key}`, label: c.label, source: c.source }))
}

/** Read a constant's value or throw — use where the engine cannot continue without it. */
export function req<T>(c: Constant<T>, id: string): T {
  if (c.value === null) throw new Error(`constant ${id} ("${c.label}") has no verified value yet`)
  return c.value
}
