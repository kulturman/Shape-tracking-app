import { describe, it, expect } from 'vitest'
import { setsForExercise, sessionsForExercise } from './workouts'
import type { WorkoutSet } from '../lib/database.types'

function makeSet(overrides: Partial<WorkoutSet> = {}): WorkoutSet {
  return {
    id: 'set-id',
    user_id: 'user-1',
    exercise_id: 'ex-1',
    date: '2026-04-27',
    set_number: 1,
    max_load_kg: 80,
    reps: 8,
    notes: null,
    created_at: '2026-04-27T00:00:00Z',
    ...overrides,
  }
}

describe('setsForExercise', () => {
  it('filters to the exercise and orders by (date, set_number)', () => {
    const sets = [
      makeSet({ id: 'b2', exercise_id: 'ex-1', date: '2026-04-28', set_number: 2 }),
      makeSet({ id: 'a1', exercise_id: 'ex-1', date: '2026-04-27', set_number: 1 }),
      makeSet({ id: 'other', exercise_id: 'ex-2', date: '2026-04-27' }),
      makeSet({ id: 'b1', exercise_id: 'ex-1', date: '2026-04-28', set_number: 1 }),
    ]
    const result = setsForExercise(sets, 'ex-1')
    expect(result.map((s) => s.id)).toEqual(['a1', 'b1', 'b2'])
  })

  it('returns empty for an unknown exercise', () => {
    expect(setsForExercise([makeSet()], 'nope')).toEqual([])
  })
})

describe('sessionsForExercise', () => {
  it('groups sets by day and computes max load and volume', () => {
    const sets = [
      makeSet({ id: 's1', date: '2026-04-27', set_number: 1, max_load_kg: 80, reps: 8 }),
      makeSet({ id: 's2', date: '2026-04-27', set_number: 2, max_load_kg: 80, reps: 7 }),
      makeSet({ id: 's3', date: '2026-04-27', set_number: 3, max_load_kg: 75, reps: 6 }),
    ]
    const [session] = sessionsForExercise(sets, 'ex-1')
    expect(session.date).toBe('2026-04-27')
    expect(session.sets).toHaveLength(3)
    expect(session.maxLoad).toBe(80)
    // 80*8 + 80*7 + 75*6 = 640 + 560 + 450 = 1650
    expect(session.volume).toBe(1650)
  })

  it('ignores sets without reps when computing volume, but not max load', () => {
    const sets = [
      makeSet({ id: 's1', date: '2026-04-27', set_number: 1, max_load_kg: 90, reps: null }),
      makeSet({ id: 's2', date: '2026-04-27', set_number: 2, max_load_kg: 80, reps: 5 }),
    ]
    const [session] = sessionsForExercise(sets, 'ex-1')
    expect(session.maxLoad).toBe(90) // heaviest set still counts
    expect(session.volume).toBe(400) // only 80*5, the reps-less set is skipped
  })

  it('returns one summary per day, oldest first', () => {
    const sets = [
      makeSet({ id: 'a', date: '2026-04-28', set_number: 1 }),
      makeSet({ id: 'b', date: '2026-04-26', set_number: 1 }),
      makeSet({ id: 'c', date: '2026-04-27', set_number: 1 }),
    ]
    const result = sessionsForExercise(sets, 'ex-1')
    expect(result.map((s) => s.date)).toEqual([
      '2026-04-26',
      '2026-04-27',
      '2026-04-28',
    ])
  })

  it('orders sets within a day by set_number regardless of input order', () => {
    const sets = [
      makeSet({ id: 's3', date: '2026-04-27', set_number: 3 }),
      makeSet({ id: 's1', date: '2026-04-27', set_number: 1 }),
      makeSet({ id: 's2', date: '2026-04-27', set_number: 2 }),
    ]
    const [session] = sessionsForExercise(sets, 'ex-1')
    expect(session.sets.map((s) => s.set_number)).toEqual([1, 2, 3])
  })

  it('returns empty for an unknown exercise', () => {
    expect(sessionsForExercise([makeSet()], 'nope')).toEqual([])
  })
})
