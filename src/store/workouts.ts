import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import type { Exercise, WorkoutSet } from '../lib/database.types'
import { EXERCISE_SEED } from '../lib/exercise-seed'

type WorkoutSetInsert = {
  exercise_id: string
  date: string
  max_load_kg: number
  reps?: number | null
  notes?: string | null
}

type WorkoutSetUpdate = {
  max_load_kg?: number
  reps?: number | null
  notes?: string | null
  date?: string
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
  upsertSet: (userId: string, values: WorkoutSetInsert) => Promise<void>
  updateSet: (id: string, values: WorkoutSetUpdate) => Promise<void>
  deleteSet: (id: string) => Promise<void>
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
    const [exercisesRes, setsRes] = await Promise.all([
      supabase
        .from('exercises')
        .select('*')
        .eq('user_id', userId)
        .order('name', { ascending: true }),
      supabase
        .from('workout_sets')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: false }),
    ])
    if (exercisesRes.error) {
      set({ loading: false })
      throw exercisesRes.error
    }
    if (setsRes.error) {
      set({ loading: false })
      throw setsRes.error
    }

    let exercises = exercisesRes.data ?? []
    if (exercises.length === 0) {
      const { data, error } = await supabase
        .from('exercises')
        .insert(EXERCISE_SEED.map((e) => ({ user_id: userId, ...e })))
        .select()
      if (error) {
        set({ loading: false })
        throw error
      }
      exercises = (data ?? []).sort((a, b) => a.name.localeCompare(b.name))
    }

    set({
      exercises,
      sets: setsRes.data ?? [],
      loaded: true,
      loading: false,
    })
  },

  async createExercise(userId, name, category = null) {
    const trimmed = name.trim()
    const existing = get().exercises.find(
      (e) => e.name.toLowerCase() === trimmed.toLowerCase(),
    )
    if (existing) return existing
    const { data, error } = await supabase
      .from('exercises')
      .insert({ user_id: userId, name: trimmed, category })
      .select()
      .single()
    if (error) throw error
    set({
      exercises: [...get().exercises, data].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    })
    return data
  },

  async upsertSet(userId, values) {
    const existing = get().sets.find(
      (s) => s.exercise_id === values.exercise_id && s.date === values.date,
    )
    if (existing) {
      const { data, error } = await supabase
        .from('workout_sets')
        .update({
          max_load_kg: values.max_load_kg,
          reps: values.reps ?? null,
          notes: values.notes ?? null,
        })
        .eq('id', existing.id)
        .select()
        .single()
      if (error) throw error
      set({ sets: get().sets.map((s) => (s.id === data.id ? data : s)) })
      return
    }
    const { data, error } = await supabase
      .from('workout_sets')
      .insert({ user_id: userId, ...values })
      .select()
      .single()
    if (error) throw error
    set({
      sets: [data, ...get().sets].sort((a, b) => (a.date < b.date ? 1 : -1)),
    })
  },

  async updateSet(id, values) {
    const { data, error } = await supabase
      .from('workout_sets')
      .update(values)
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    set({
      sets: get()
        .sets.map((s) => (s.id === data.id ? data : s))
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    })
  },

  async deleteSet(id) {
    const { error } = await supabase.from('workout_sets').delete().eq('id', id)
    if (error) throw error
    set({ sets: get().sets.filter((s) => s.id !== id) })
  },

  reset() {
    set({ exercises: [], sets: [], loaded: false })
  },
}))

export function setsForExercise(
  sets: WorkoutSet[],
  exerciseId: string,
): WorkoutSet[] {
  return sets
    .filter((s) => s.exercise_id === exerciseId)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
}

export function latestSetForExercise(
  sets: WorkoutSet[],
  exerciseId: string,
): WorkoutSet | undefined {
  return sets
    .filter((s) => s.exercise_id === exerciseId)
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0]
}
