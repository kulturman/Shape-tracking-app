import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../store/auth'

export function AuthCallbackPage() {
  const { status, session, profile } = useAuth()
  const [waited, setWaited] = useState(false)

  // detectSessionInUrl is enabled on the client, so the SDK parses the URL
  // hash automatically and fires onAuthStateChange. We just wait for the
  // store to finish initializing and then redirect.
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), 200)
    return () => clearTimeout(t)
  }, [])

  if (status === 'loading' || !waited) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-stone-50 text-stone-400 text-sm">
        Connexion en cours…
      </main>
    )
  }

  if (!session) return <Navigate to="/login" replace />
  if (!profile) return <Navigate to="/onboarding" replace />
  return <Navigate to="/" replace />
}
