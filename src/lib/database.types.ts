// Types describing the public schema. Hand-written for now; can be replaced
// later by `supabase gen types typescript` if we want strict end-to-end types.

export type TrainingType = 'force' | 'hypertrophie'

export const TRAINING_TYPES: { value: TrainingType; label: string }[] = [
  { value: 'force', label: 'Force' },
  { value: 'hypertrophie', label: 'Hypertrophie' },
]

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          created_at: string
          display_name: string
          start_weight_kg: number
          target_weight_kg: number
          height_cm: number
          start_date: string
        }
        Insert: {
          id: string
          display_name: string
          start_weight_kg: number
          target_weight_kg: number
          height_cm: number
          start_date?: string
          created_at?: string
        }
        Update: Partial<{
          display_name: string
          start_weight_kg: number
          target_weight_kg: number
          height_cm: number
          start_date: string
        }>
        Relationships: []
      }
      entries: {
        Row: {
          id: string
          user_id: string
          date: string
          weight_kg: number | null
          mood: number | null
          energy: number | null
          sleep_quality: number | null
          sleep_hours: number | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          date: string
          weight_kg?: number | null
          mood?: number | null
          energy?: number | null
          sleep_quality?: number | null
          sleep_hours?: number | null
          notes?: string | null
          created_at?: string
        }
        Update: Partial<{
          date: string
          weight_kg: number | null
          mood: number | null
          energy: number | null
          sleep_quality: number | null
          sleep_hours: number | null
          notes: string | null
        }>
        Relationships: []
      }
      measurements: {
        Row: {
          id: string
          user_id: string
          date: string
          waist_cm: number | null
          hips_cm: number | null
          neck_cm: number | null
          arm_cm: number | null
          bicep_cm: number | null
          chest_cm: number | null
          thigh_cm: number | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          date: string
          waist_cm?: number | null
          hips_cm?: number | null
          neck_cm?: number | null
          arm_cm?: number | null
          bicep_cm?: number | null
          chest_cm?: number | null
          thigh_cm?: number | null
          created_at?: string
        }
        Update: Partial<{
          date: string
          waist_cm: number | null
          hips_cm: number | null
          neck_cm: number | null
          arm_cm: number | null
          bicep_cm: number | null
          chest_cm: number | null
          thigh_cm: number | null
        }>
        Relationships: []
      }
      exercises: {
        Row: {
          id: string
          user_id: string
          name: string
          category: string | null
          created_at: string
          archived_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          category?: string | null
          created_at?: string
          archived_at?: string | null
        }
        Update: Partial<{
          name: string
          category: string | null
          archived_at: string | null
        }>
        Relationships: []
      }
      workout_sets: {
        Row: {
          id: string
          user_id: string
          exercise_id: string
          date: string
          set_number: number
          max_load_kg: number
          reps: number | null
          training_type: TrainingType
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          exercise_id: string
          date: string
          set_number?: number
          max_load_kg: number
          reps?: number | null
          training_type?: TrainingType
          notes?: string | null
          created_at?: string
        }
        Update: Partial<{
          date: string
          set_number: number
          max_load_kg: number
          reps: number | null
          training_type: TrainingType
          notes: string | null
        }>
        Relationships: []
      }
      photos: {
        Row: {
          id: string
          user_id: string
          date: string
          angle: 'face' | 'profile' | 'back'
          storage_path: string
          weight_at_photo_kg: number | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          date: string
          angle: 'face' | 'profile' | 'back'
          storage_path: string
          weight_at_photo_kg?: number | null
          created_at?: string
        }
        Update: Partial<{
          date: string
          angle: 'face' | 'profile' | 'back'
          storage_path: string
          weight_at_photo_kg: number | null
        }>
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
  }
}

export type Profile = Database['public']['Tables']['profiles']['Row']
export type Entry = Database['public']['Tables']['entries']['Row']
export type Measurement = Database['public']['Tables']['measurements']['Row']
export type Photo = Database['public']['Tables']['photos']['Row']
export type Exercise = Database['public']['Tables']['exercises']['Row']
export type WorkoutSet = Database['public']['Tables']['workout_sets']['Row']
