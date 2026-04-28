import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import type { Measurement } from '../lib/database.types'

type MeasurementInsert = {
  waist_cm?: number | null
  hips_cm?: number | null
  neck_cm?: number | null
  arm_cm?: number | null
  bicep_cm?: number | null
  chest_cm?: number | null
  thigh_cm?: number | null
}

type MeasurementsState = {
  measurements: Measurement[]
  loaded: boolean
  loading: boolean
  load: (userId: string) => Promise<void>
  insert: (userId: string, date: string, values: MeasurementInsert) => Promise<void>
  reset: () => void
}

export const useMeasurements = create<MeasurementsState>((set, get) => ({
  measurements: [],
  loaded: false,
  loading: false,

  async load(userId) {
    if (get().loading) return
    set({ loading: true })
    const { data, error } = await supabase
      .from('measurements')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
    set({ loading: false })
    if (error) throw error
    set({ measurements: data ?? [], loaded: true })
  },

  async insert(userId, date, values) {
    const { data, error } = await supabase
      .from('measurements')
      .insert({ user_id: userId, date, ...values })
      .select()
      .single()
    if (error) throw error
    set({
      measurements: [data, ...get().measurements].sort((a, b) =>
        a.date < b.date ? 1 : -1,
      ),
    })
  },

  reset() {
    set({ measurements: [], loaded: false })
  },
}))
