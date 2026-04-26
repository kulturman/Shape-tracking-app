import { useAuth } from '../store/auth'

export function HomePage() {
  const { profile, signOut } = useAuth()

  return (
    <main className="min-h-screen bg-stone-50 px-6 py-10">
      <div className="mx-auto w-full max-w-sm space-y-6">
        <header className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight text-stone-900">
            {profile?.display_name}
          </h1>
          <p className="text-sm text-stone-500">
            Objectif : {profile?.target_weight_kg} kg
          </p>
        </header>

        <div className="rounded-xl border border-stone-200 bg-white p-6 text-center">
          <p className="text-xs uppercase tracking-wider text-stone-400">
            Auth OK
          </p>
          <p className="mt-2 text-sm text-stone-600">
            Le tableau de bord arrive à la prochaine étape.
          </p>
        </div>

        <button
          onClick={() => void signOut()}
          className="w-full rounded-lg border border-stone-300 bg-white px-4 py-3 text-stone-700 hover:bg-stone-100"
        >
          Se déconnecter
        </button>
      </div>
    </main>
  )
}
