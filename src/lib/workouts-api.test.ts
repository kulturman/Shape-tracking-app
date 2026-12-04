import { describe, it, expect, vi, beforeEach } from 'vitest'

// Records every backend call, in order, so we can assert on the sequence.
const calls: Array<{ op: string; args?: unknown }> = []
let failOn: 'upsert' | 'delete' | null = null

vi.mock('./supabase', () => {
  const builder = (table: string) => {
    let op = ''
    const chain: Record<string, unknown> = {}
    const record = (name: string, args?: unknown) => {
      calls.push({ op: `${table}.${name}`, args })
      return chain
    }
    chain.upsert = (rows: unknown, opts: unknown) => {
      op = 'upsert'
      return record('upsert', { rows, opts })
    }
    chain.delete = () => {
      op = 'delete'
      return record('delete')
    }
    chain.select = () => chain
    chain.eq = (col: string, val: unknown) => record('eq', { col, val })
    chain.gt = (col: string, val: unknown) => record('gt', { col, val })
    // Awaiting the chain resolves like a Supabase query would.
    chain.then = (resolve: (v: unknown) => void) =>
      resolve(
        failOn === op
          ? { data: null, error: new Error(`${op} failed`) }
          : { data: op === 'upsert' ? [{ id: 'saved' }] : null, error: null },
      )
    return chain
  }
  return { supabase: { from: builder } }
})

import { workoutsApi } from './workouts-api'

const row = (n: number) => ({
  set_number: n,
  max_load_kg: 80,
  reps: 8,
  notes: null,
})

beforeEach(() => {
  calls.length = 0
  failOn = null
})

describe('workoutsApi.replaceSession', () => {
  it('writes the new series BEFORE deleting leftovers', async () => {
    await workoutsApi.replaceSession('u', 'ex', '2026-11-27', [row(1), row(2)], 'force')

    const ops = calls.map((c) => c.op)
    expect(ops.indexOf('workout_sets.upsert')).toBeGreaterThanOrEqual(0)
    expect(ops.indexOf('workout_sets.upsert')).toBeLessThan(
      ops.indexOf('workout_sets.delete'),
    )
  })

  it('upserts on the unique key and tags every row with the training type', async () => {
    await workoutsApi.replaceSession('u', 'ex', '2026-11-27', [row(1), row(2)], 'hypertrophie')

    const upsert = calls.find((c) => c.op === 'workout_sets.upsert')!
      .args as { rows: Array<Record<string, unknown>>; opts: unknown }
    expect(upsert.opts).toEqual({
      onConflict: 'user_id,exercise_id,date,set_number',
    })
    expect(upsert.rows).toHaveLength(2)
    expect(upsert.rows.every((r) => r.training_type === 'hypertrophie')).toBe(true)
    expect(upsert.rows.every((r) => r.user_id === 'u' && r.exercise_id === 'ex')).toBe(true)
  })

  it('only deletes series beyond the new count', async () => {
    await workoutsApi.replaceSession('u', 'ex', '2026-11-27', [row(1), row(2)], 'force')

    const gt = calls.find((c) => c.op === 'workout_sets.gt')!.args
    expect(gt).toEqual({ col: 'set_number', val: 2 })
  })

  it('with no rows, skips the write and deletes the whole day (set_number > 0)', async () => {
    await workoutsApi.replaceSession('u', 'ex', '2026-11-27', [], 'force')

    expect(calls.some((c) => c.op === 'workout_sets.upsert')).toBe(false)
    expect(calls.find((c) => c.op === 'workout_sets.gt')!.args).toEqual({
      col: 'set_number',
      val: 0,
    })
  })

  it('does not delete anything when the write fails (no data loss)', async () => {
    failOn = 'upsert'
    await expect(
      workoutsApi.replaceSession('u', 'ex', '2026-11-27', [row(1)], 'force'),
    ).rejects.toThrow('upsert failed')

    expect(calls.some((c) => c.op === 'workout_sets.delete')).toBe(false)
  })

  it('surfaces a failure of the cleanup step', async () => {
    failOn = 'delete'
    await expect(
      workoutsApi.replaceSession('u', 'ex', '2026-11-27', [row(1)], 'force'),
    ).rejects.toThrow('delete failed')
  })
})
