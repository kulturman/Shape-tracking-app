import { supabase } from './supabase'
import type {
  Exercise,
  TrainingType,
  WorkoutSet,
} from './database.types'
import type { SeedExercise } from './exercise-seed'

// Single place that talks to the backend for workouts. The store only calls
// these functions, so swapping Supabase for another backend later means
// rewriting this file, not the app.

export type SetRow = {
  set_number: number
  max_load_kg: number
  reps: number | null
  notes: string | null
}

export const workoutsApi = {
  async listExercises(userId: string): Promise<Exercise[]> {
    const { data, error } = await supabase
      .from('exercises')
      .select('*')
      .eq('user_id', userId)
      .order('name', { ascending: true })
    if (error) throw error
    return data ?? []
  },

  async listSets(userId: string): Promise<WorkoutSet[]> {
    const { data, error } = await supabase
      .from('workout_sets')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
    if (error) throw error
    return data ?? []
  },

  async seedExercises(
    userId: string,
    seed: SeedExercise[],
  ): Promise<Exercise[]> {
    const { data, error } = await supabase
      .from('exercises')
      .insert(seed.map((e) => ({ user_id: userId, ...e })))
      .select()
    if (error) throw error
    return data ?? []
  },

  async createExercise(
    userId: string,
    name: string,
    category: string | null,
  ): Promise<Exercise> {
    const { data, error } = await supabase
      .from('exercises')
      .insert({ user_id: userId, name, category })
      .select()
      .single()
    if (error) throw error
    return data
  },

  // Replace every series of one exercise on one day with `rows`.
  //
  // Order matters: write the new series FIRST (upsert on the unique key, so
  // it is idempotent and safe to retry), THEN delete the leftovers. A failure
  // between the two steps leaves the new data saved plus, at worst, some old
  // extra series — never an empty day. (The previous delete-then-insert lost
  // the whole day when the second call failed.)
  async replaceSession(
    userId: string,
    exerciseId: string,
    date: string,
    rows: SetRow[],
    trainingType: TrainingType,
  ): Promise<WorkoutSet[]> {
    let saved: WorkoutSet[] = []

    if (rows.length > 0) {
      const { data, error } = await supabase
        .from('workout_sets')
        .upsert(
          rows.map((r) => ({
            user_id: userId,
            exercise_id: exerciseId,
            date,
            training_type: trainingType,
            ...r,
          })),
          { onConflict: 'user_id,exercise_id,date,set_number' },
        )
        .select()
      if (error) throw error
      saved = data ?? []
    }

    // Remove series beyond the new count (all of them when rows is empty).
    const { error: delError } = await supabase
      .from('workout_sets')
      .delete()
      .eq('user_id', userId)
      .eq('exercise_id', exerciseId)
      .eq('date', date)
      .gt('set_number', rows.length)
    if (delError) throw delError

    return saved
  },
}
