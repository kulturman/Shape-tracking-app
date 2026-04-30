import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../store/auth'

export function LoginPage() {
  const { status, session, signInWithEmail, signInWithGoogle } = useAuth()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (sent) setError(null)
  }, [sent])

  if (status === 'ready' && session) return <Navigate to="/" replace />

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      await signInWithEmail(email.trim())
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleGoogle() {
    setError(null)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue')
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-stone-900 px-6">
      <div className="w-full max-w-sm space-y-8">
        <header className="text-center space-y-2">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 backdrop-blur">
            <span className="text-2xl font-bold text-white">A26</span>
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white">
            Arnaud 2026
          </h1>
          <p className="text-sm text-stone-400">
            Suis ta transformation, jour par jour
          </p>
        </header>

        {sent ? (
          <div className="rounded-xl border border-stone-700 bg-stone-800 p-5 text-center">
            <p className="text-sm text-stone-300">
              Lien magique envoy&eacute; &agrave;
            </p>
            <p className="mt-1 font-medium text-white">{email}</p>
            <p className="mt-2 text-xs text-stone-500">
              Ouvre-le sur ce m&ecirc;me appareil
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="ton@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-stone-700 bg-stone-800 px-4 py-3.5 text-white placeholder-stone-500 focus:border-stone-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-white px-4 py-3.5 text-stone-900 font-semibold hover:bg-stone-100 transition-colors disabled:opacity-50"
            >
              {submitting ? 'Envoi…' : 'Recevoir un lien magique'}
            </button>
          </form>
        )}

        <div className="flex items-center gap-3 text-xs text-stone-600 uppercase tracking-wider">
          <div className="flex-1 border-t border-stone-700" />
          ou
          <div className="flex-1 border-t border-stone-700" />
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          className="w-full rounded-xl border border-stone-700 bg-stone-800 px-4 py-3.5 text-white font-medium hover:bg-stone-700 transition-colors"
        >
          Continuer avec Google
        </button>

        {error && (
          <p className="text-sm text-rose-400 text-center">{error}</p>
        )}
      </div>
    </main>
  )
}
