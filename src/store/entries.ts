import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import type { Entry } from '../lib/database.types'

type EntryUpdate = {
  weight_kg?: number | null
  mood?: number | null
  energy?: number | null
  sleep_quality?: number | null
  sleep_hours?: number | null
  notes?: string | null
}

type EntriesState = {
  entries: Entry[]
  loaded: boolean
  loading: boolean
  load: (userId: string) => Promise<void>
  upsertForDate: (
    userId: string,
    date: string,
    values: EntryUpdate,
  ) => Promise<void>
  reset: () => void
}

export const useEntries = create<EntriesState>((set, get) => ({
  entries: [],
  loaded: false,
  loading: false,

  async load(userId) {
    if (get().loading) return
    set({ loading: true })
    const { data, error } = await supabase
      .from('entries')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
    set({ loading: false })
    if (error) throw error
    set({ entries: data ?? [], loaded: true })
  },

  async upsertForDate(userId, date, values) {
    const existing = get().entries.find((e) => e.date === date)
    if (existing) {
      const { data, error } = await supabase
        .from('entries')
        .update(values)
        .eq('id', existing.id)
        .select()
        .single()
      if (error) throw error
      set({
        entries: get().entries.map((e) => (e.id === data.id ? data : e)),
      })
      return
    }
    const { data, error } = await supabase
      .from('entries')
      .insert({ user_id: userId, date, ...values })
      .select()
      .single()
    if (error) throw error
    set({
      entries: [data, ...get().entries].sort((a, b) =>
        a.date < b.date ? 1 : -1,
      ),
    })
  },

  reset() {
    set({ entries: [], loaded: false })
  },
}))

export function entryForDate(entries: Entry[], date: string): Entry | undefined {
  return entries.find((e) => e.date === date)
}
