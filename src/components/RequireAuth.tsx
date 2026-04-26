import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../store/auth'

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, session } = useAuth()
  if (status === 'loading') return <FullPageSpinner />
  if (!session) return <Navigate to="/login" replace />
  return <>{children}</>
}

export function RequireProfile({ children }: { children: ReactNode }) {
  const { status, session, profile } = useAuth()
  if (status === 'loading') return <FullPageSpinner />
  if (!session) return <Navigate to="/login" replace />
  if (!profile) return <Navigate to="/onboarding" replace />
  return <>{children}</>
}

function FullPageSpinner() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 text-stone-400">
      <div className="text-sm">Chargement…</div>
    </div>
  )
}
