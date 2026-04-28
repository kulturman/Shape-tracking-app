import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { compressImage } from '../lib/compress-image'
import type { Photo } from '../lib/database.types'

type Angle = 'face' | 'profile' | 'back'

type PhotosState = {
  photos: Photo[]
  loaded: boolean
  loading: boolean
  load: (userId: string) => Promise<void>
  upload: (
    userId: string,
    date: string,
    angle: Angle,
    file: File,
    weightKg: number | null,
  ) => Promise<void>
  getUrl: (storagePath: string) => Promise<string>
  reset: () => void
}

export const usePhotos = create<PhotosState>((set, get) => ({
  photos: [],
  loaded: false,
  loading: false,

  async load(userId) {
    if (get().loading) return
    set({ loading: true })
    const { data, error } = await supabase
      .from('photos')
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
    set({ loading: false })
    if (error) throw error
    set({ photos: data ?? [], loaded: true })
  },

  async upload(userId, date, angle, file, weightKg) {
    const blob = await compressImage(file)
    const path = `${userId}/${date}/${angle}.jpg`

    const { error: storageError } = await supabase.storage
      .from('photos')
      .upload(path, blob, { contentType: 'image/jpeg', upsert: true })
    if (storageError) throw storageError

    const existing = get().photos.find(
      (p) => p.user_id === userId && p.date === date && p.angle === angle,
    )

    if (existing) {
      const { data, error } = await supabase
        .from('photos')
        .update({ storage_path: path, weight_at_photo_kg: weightKg })
        .eq('id', existing.id)
        .select()
        .single()
      if (error) throw error
      set({ photos: get().photos.map((p) => (p.id === data.id ? data : p)) })
    } else {
      const { data, error } = await supabase
        .from('photos')
        .insert({
          user_id: userId,
          date,
          angle,
          storage_path: path,
          weight_at_photo_kg: weightKg,
        })
        .select()
        .single()
      if (error) throw error
      set({
        photos: [data, ...get().photos].sort((a, b) =>
          a.date < b.date ? 1 : -1,
        ),
      })
    }
  },

  async getUrl(storagePath) {
    const { data, error } = await supabase.storage
      .from('photos')
      .createSignedUrl(storagePath, 3600)
    if (error) throw error
    return data.signedUrl
  },

  reset() {
    set({ photos: [], loaded: false })
  },
}))

export function photosByDate(photos: Photo[]): Map<string, Photo[]> {
  const map = new Map<string, Photo[]>()
  for (const p of photos) {
    const arr = map.get(p.date) ?? []
    arr.push(p)
    map.set(p.date, arr)
  }
  return map
}
