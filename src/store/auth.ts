import { create } from 'zustand'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Profile } from '../lib/database.types'

type AuthState = {
  session: Session | null
  profile: Profile | null
  status: 'loading' | 'ready'
  init: () => Promise<void>
  refreshProfile: () => Promise<void>
  signInWithEmail: (email: string) => Promise<void>
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
}

const redirectTo = `${window.location.origin}/auth/callback`

export const useAuth = create<AuthState>((set, get) => ({
  session: null,
  profile: null,
  status: 'loading',

  async init() {
    const { data } = await supabase.auth.getSession()
    set({ session: data.session })
    if (data.session) await get().refreshProfile()
    set({ status: 'ready' })

    supabase.auth.onAuthStateChange(async (_event, session) => {
      set({ session })
      if (session) await get().refreshProfile()
      else set({ profile: null })
    })
  },

  async refreshProfile() {
    const userId = get().session?.user.id
    if (!userId) {
      set({ profile: null })
      return
    }
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
    if (error) throw error
    set({ profile: data })
  },

  async signInWithEmail(email) {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo },
    })
    if (error) throw error
  },

  async signInWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    })
    if (error) throw error
  },

  async signOut() {
    await supabase.auth.signOut()
  },
}))
