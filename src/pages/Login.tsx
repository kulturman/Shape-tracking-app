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
    <main className="min-h-screen flex items-center justify-center bg-stone-50 px-6">
      <div className="w-full max-w-sm space-y-6">
        <header className="text-center space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
            Bienvenue
          </h1>
          <p className="text-sm text-stone-500">
            Connecte-toi pour suivre ta progression
          </p>
        </header>

        {sent ? (
          <div className="rounded-lg border border-stone-200 bg-white p-4 text-sm text-stone-700">
            ✉️ Lien magique envoyé à <strong>{email}</strong>. Ouvre-le sur ce
            même appareil.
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
              className="w-full rounded-lg border border-stone-300 bg-white px-4 py-3 text-stone-900 placeholder-stone-400 focus:border-stone-900 focus:outline-none"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-stone-900 px-4 py-3 text-white font-medium disabled:opacity-50"
            >
              {submitting ? 'Envoi…' : 'Recevoir un lien magique'}
            </button>
          </form>
        )}

        <div className="flex items-center gap-3 text-xs text-stone-400 uppercase tracking-wider">
          <div className="flex-1 border-t border-stone-200" />
          ou
          <div className="flex-1 border-t border-stone-200" />
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          className="w-full rounded-lg border border-stone-300 bg-white px-4 py-3 text-stone-900 font-medium hover:bg-stone-100"
        >
          Continuer avec Google
        </button>

        {error && (
          <p className="text-sm text-red-600 text-center">{error}</p>
        )}
      </div>
    </main>
  )
}
