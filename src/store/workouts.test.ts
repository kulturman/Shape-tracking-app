import { describe, it, expect } from 'vitest'
import {
  setsForExercise,
  sessionsForExercise,
  exerciseProgress,
  exerciseRecords,
} from './workouts'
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
    training_type: 'force',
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

describe('exerciseProgress', () => {
  it('returns empty progress when there is no history', () => {
    expect(exerciseProgress([], 'ex-1')).toEqual({
      sessionCount: 0,
      lastLoad: null,
      lastDate: null,
      trend: null,
    })
  })

  it('reports last load and date, with null trend for a single session', () => {
    const sets = [makeSet({ date: '2026-04-27', max_load_kg: 80 })]
    expect(exerciseProgress(sets, 'ex-1')).toEqual({
      sessionCount: 1,
      lastLoad: 80,
      lastDate: '2026-04-27',
      trend: null,
    })
  })

  it('compares the last session with the previous one of the same training type', () => {
    // Force 100 → hypertrophy 70 → force 105: the trend is up (vs 100),
    // not down (vs the lighter hypertrophy day in between).
    const result = exerciseProgress(
      [
        makeSet({ id: 'a', date: '2026-04-20', max_load_kg: 100, training_type: 'force' }),
        makeSet({ id: 'b', date: '2026-04-23', max_load_kg: 70, training_type: 'hypertrophie' }),
        makeSet({ id: 'c', date: '2026-04-27', max_load_kg: 105, training_type: 'force' }),
      ],
      'ex-1',
    )
    expect(result.trend).toBe('up')
    expect(result.lastLoad).toBe(105)
  })

  it('has no trend when the last session has no earlier one of its type', () => {
    const result = exerciseProgress(
      [
        makeSet({ id: 'a', date: '2026-04-20', max_load_kg: 100, training_type: 'force' }),
        makeSet({ id: 'b', date: '2026-04-27', max_load_kg: 70, training_type: 'hypertrophie' }),
      ],
      'ex-1',
    )
    expect(result.trend).toBeNull()
  })

  it('marks trend up/down/flat from the last two sessions', () => {
    const up = exerciseProgress(
      [
        makeSet({ id: 'a', date: '2026-04-26', max_load_kg: 75 }),
        makeSet({ id: 'b', date: '2026-04-27', max_load_kg: 80 }),
      ],
      'ex-1',
    )
    expect(up.trend).toBe('up')
    expect(up.lastLoad).toBe(80)

    const down = exerciseProgress(
      [
        makeSet({ id: 'a', date: '2026-04-26', max_load_kg: 80 }),
        makeSet({ id: 'b', date: '2026-04-27', max_load_kg: 75 }),
      ],
      'ex-1',
    )
    expect(down.trend).toBe('down')

    const flat = exerciseProgress(
      [
        makeSet({ id: 'a', date: '2026-04-26', max_load_kg: 80 }),
        makeSet({ id: 'b', date: '2026-04-27', max_load_kg: 80 }),
      ],
      'ex-1',
    )
    expect(flat.trend).toBe('flat')
  })
})

describe('exerciseRecords', () => {
  it('returns null when there is no history', () => {
    expect(exerciseRecords([], 'ex-1')).toBeNull()
  })

  it('computes all-time max load and volume', () => {
    const sets = [
      makeSet({ id: 'a', date: '2026-04-26', set_number: 1, max_load_kg: 80, reps: 8 }),
      makeSet({ id: 'b', date: '2026-04-27', set_number: 1, max_load_kg: 85, reps: 3 }),
    ]
    const rec = exerciseRecords(sets, 'ex-1')!
    expect(rec.maxLoad).toBe(85)
    // best single-session volume: 80*8 = 640 vs 85*3 = 255
    expect(rec.maxVolume).toBe(640)
  })

  it('tracks the heaviest load per rep count, ignoring reps-less sets', () => {
    const sets = [
      makeSet({ id: 'a', date: '2026-04-26', set_number: 1, max_load_kg: 80, reps: 5 }),
      makeSet({ id: 'b', date: '2026-04-27', set_number: 1, max_load_kg: 82.5, reps: 5 }),
      makeSet({ id: 'c', date: '2026-04-27', set_number: 2, max_load_kg: 70, reps: 8 }),
      makeSet({ id: 'd', date: '2026-04-28', set_number: 1, max_load_kg: 90, reps: null }),
    ]
    const rec = exerciseRecords(sets, 'ex-1')!
    expect(rec.bestByReps).toEqual([
      { reps: 5, load: 82.5 },
      { reps: 8, load: 70 },
    ])
  })
})
