import { create } from 'zustand'
import { workoutsApi } from '../lib/workouts-api'
import type {
  Exercise,
  TrainingType,
  WorkoutSet,
} from '../lib/database.types'
import { EXERCISE_SEED } from '../lib/exercise-seed'

// One series the user enters in the modal. set_number is derived from order.
export type SeriesInput = {
  max_load_kg: number
  reps: number | null
  notes?: string | null
}

type WorkoutsState = {
  exercises: Exercise[]
  sets: WorkoutSet[]
  loaded: boolean
  loading: boolean
  load: (userId: string) => Promise<void>
  createExercise: (
    userId: string,
    name: string,
    category?: string | null,
  ) => Promise<Exercise>
  // Replace all series of one exercise on one day with `series` (ordered).
  // Empty `series` deletes the session for that exercise/day. Every series of
  // the exercise/day gets the same `trainingType` (defaults to 'force').
  saveSession: (
    userId: string,
    exerciseId: string,
    date: string,
    series: SeriesInput[],
    trainingType?: TrainingType,
  ) => Promise<void>
  reset: () => void
}

export const useWorkouts = create<WorkoutsState>((set, get) => ({
  exercises: [],
  sets: [],
  loaded: false,
  loading: false,

  async load(userId) {
    if (get().loading) return
    set({ loading: true })
    try {
      const [fetched, sets] = await Promise.all([
        workoutsApi.listExercises(userId),
        workoutsApi.listSets(userId),
      ])

      let exercises = fetched
      if (exercises.length === 0) {
        exercises = (
          await workoutsApi.seedExercises(userId, EXERCISE_SEED)
        ).sort((a, b) => a.name.localeCompare(b.name))
      }

      set({ exercises, sets, loaded: true, loading: false })
    } catch (err) {
      set({ loading: false })
      throw err
    }
  },

  async createExercise(userId, name, category = null) {
    const trimmed = name.trim()
    const existing = get().exercises.find(
      (e) => e.name.toLowerCase() === trimmed.toLowerCase(),
    )
    if (existing) return existing
    const created = await workoutsApi.createExercise(userId, trimmed, category)
    set({
      exercises: [...get().exercises, created].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    })
    return created
  },

  async saveSession(userId, exerciseId, date, series, trainingType = 'force') {
    // The API writes the new series before removing the old leftovers, so a
    // failure part-way never leaves the day empty (see workouts-api.ts).
    const inserted = await workoutsApi.replaceSession(
      userId,
      exerciseId,
      date,
      series.map((s, i) => ({
        set_number: i + 1,
        max_load_kg: s.max_load_kg,
        reps: s.reps ?? null,
        notes: s.notes ?? null,
      })),
      trainingType,
    )

    // Swap out every set that belonged to this exercise/day, add the new ones.
    const others = get().sets.filter(
      (s) => !(s.exercise_id === exerciseId && s.date === date),
    )
    set({
      sets: [...inserted, ...others].sort((a, b) => (a.date < b.date ? 1 : -1)),
    })
  },

  reset() {
    set({ exercises: [], sets: [], loaded: false })
  },
}))

// All sets of one exercise, oldest first, ordered by (date, set_number).
export function setsForExercise(
  sets: WorkoutSet[],
  exerciseId: string,
): WorkoutSet[] {
  return sets
    .filter((s) => s.exercise_id === exerciseId)
    .sort((a, b) =>
      a.date === b.date ? a.set_number - b.set_number : a.date < b.date ? -1 : 1,
    )
}

// One entry per day for an exercise, with the day's series and its aggregates.
// maxLoad = heaviest set of the day. volume = Σ(load × reps) over sets that
// have reps (sets without reps can't contribute to volume).
export type SessionSummary = {
  date: string
  trainingType: TrainingType
  sets: WorkoutSet[]
  maxLoad: number
  volume: number
}

export function sessionsForExercise(
  sets: WorkoutSet[],
  exerciseId: string,
): SessionSummary[] {
  const byDate = new Map<string, WorkoutSet[]>()
  for (const s of sets) {
    if (s.exercise_id !== exerciseId) continue
    const list = byDate.get(s.date) ?? []
    list.push(s)
    byDate.set(s.date, list)
  }

  const summaries: SessionSummary[] = []
  for (const [date, daySets] of byDate) {
    const ordered = [...daySets].sort((a, b) => a.set_number - b.set_number)
    const maxLoad = Math.max(...ordered.map((s) => s.max_load_kg))
    const volume = ordered.reduce(
      (sum, s) => sum + (s.reps != null ? s.max_load_kg * s.reps : 0),
      0,
    )
    summaries.push({
      date,
      trainingType: ordered[0].training_type,
      sets: ordered,
      maxLoad,
      volume,
    })
  }

  return summaries.sort((a, b) => (a.date < b.date ? -1 : 1))
}

// Lightweight preview for the exercise catalogue. trend compares the last
// session's max load with the previous one. null fields mean no history.
export type ExerciseProgress = {
  sessionCount: number
  lastLoad: number | null
  lastDate: string | null
  trend: 'up' | 'down' | 'flat' | null
}

export function exerciseProgress(
  sets: WorkoutSet[],
  exerciseId: string,
): ExerciseProgress {
  const sessions = sessionsForExercise(sets, exerciseId)
  if (sessions.length === 0) {
    return { sessionCount: 0, lastLoad: null, lastDate: null, trend: null }
  }
  const last = sessions[sessions.length - 1]
  // Compare like with like: a heavy force day vs a lighter hypertrophy day is
  // not a regression, so the reference is the previous session of the same type.
  const prev = sessions
    .slice(0, -1)
    .reverse()
    .find((s) => s.trainingType === last.trainingType)
  let trend: ExerciseProgress['trend'] = null
  if (prev) {
    trend =
      last.maxLoad > prev.maxLoad
        ? 'up'
        : last.maxLoad < prev.maxLoad
          ? 'down'
          : 'flat'
  }
  return {
    sessionCount: sessions.length,
    lastLoad: last.maxLoad,
    lastDate: last.date,
    trend,
  }
}

// Personal records for the detail page. bestByReps maps a rep count to the
// heaviest load ever lifted for exactly that many reps (sets without reps are
// ignored). maxLoad / maxVolume are all-time bests across sessions.
export type ExerciseRecords = {
  maxLoad: number
  maxVolume: number
  bestByReps: { reps: number; load: number }[]
}

export function exerciseRecords(
  sets: WorkoutSet[],
  exerciseId: string,
): ExerciseRecords | null {
  const exSets = sets.filter((s) => s.exercise_id === exerciseId)
  if (exSets.length === 0) return null

  const sessions = sessionsForExercise(sets, exerciseId)
  const maxLoad = Math.max(...sessions.map((s) => s.maxLoad))
  const maxVolume = Math.max(...sessions.map((s) => s.volume))

  const byReps = new Map<number, number>()
  for (const s of exSets) {
    if (s.reps == null) continue
    const current = byReps.get(s.reps)
    if (current == null || s.max_load_kg > current) {
      byReps.set(s.reps, s.max_load_kg)
    }
  }
  const bestByReps = Array.from(byReps.entries())
    .map(([reps, load]) => ({ reps, load }))
    .sort((a, b) => a.reps - b.reps)

  return { maxLoad, maxVolume, bestByReps }
}
