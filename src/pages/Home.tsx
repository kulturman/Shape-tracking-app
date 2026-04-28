import { useEffect, useMemo, useState } from 'react'
import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import { Link } from 'react-router-dom'
import { useAuth } from '../store/auth'
import { useEntries, entryForDate } from '../store/entries'
import { WeightModal } from '../components/WeightModal'
import { WellnessCard } from '../components/WellnessCard'
import { deltaIsGood, formatDelta } from '../lib/weight'

const TARGET_DURATION_DAYS = 360

export function HomePage() {
  const { session, profile, signOut } = useAuth()
  const { entries, loaded, load, upsertForDate } = useEntries()
  const [modalOpen, setModalOpen] = useState(false)

  const userId = session?.user.id

  useEffect(() => {
    if (userId && !loaded) void load(userId)
  }, [userId, loaded, load])

  const today = format(new Date(), 'yyyy-MM-dd')
  const todayEntry = useMemo(
    () => entryForDate(entries, today),
    [entries, today],
  )

  if (!profile) return null

  const dayNumber =
    differenceInCalendarDays(new Date(), parseISO(profile.start_date)) + 1
  const todayWeight = todayEntry?.weight_kg ?? null
  const delta =
    todayWeight !== null ? todayWeight - profile.start_weight_kg : null

  const avg7 = useMemo(() => {
    const recent = entries
      .filter((e) => e.weight_kg !== null)
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, 7)
    if (recent.length < 2) return null
    const sum = recent.reduce((s, e) => s + e.weight_kg!, 0)
    return sum / recent.length
  }, [entries])

  async function handleSave(weight: number) {
    if (!userId) return
    await upsertForDate(userId, today, { weight_kg: weight })
  }

  async function handleSaveWellness(values: {
    mood: number | null
    energy: number | null
    sleep_quality: number | null
    sleep_hours: number | null
  }) {
    if (!userId) return
    await upsertForDate(userId, today, values)
  }

  return (
    <main className="min-h-screen bg-stone-50">
      <div className="mx-auto w-full max-w-md px-5 py-8 space-y-6">
        <header className="flex items-baseline justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
              {profile.display_name}
            </h1>
            <p className="text-sm text-stone-500">
              Jour {Math.max(1, dayNumber)} / ~{TARGET_DURATION_DAYS}
            </p>
          </div>
          <button
            onClick={() => void signOut()}
            className="text-xs text-stone-400 hover:text-stone-700"
          >
            Déconnexion
          </button>
        </header>

        <WeightCard
          weightKg={todayWeight}
          delta={delta}
          avg7={avg7}
          startWeight={profile.start_weight_kg}
          targetWeight={profile.target_weight_kg}
          onOpenModal={() => setModalOpen(true)}
        />

        <WellnessCard
          key={todayEntry?.id ?? 'new'}
          initial={{
            mood: todayEntry?.mood ?? null,
            energy: todayEntry?.energy ?? null,
            sleep_quality: todayEntry?.sleep_quality ?? null,
            sleep_hours: todayEntry?.sleep_hours ?? null,
          }}
          onSave={handleSaveWellness}
        />

        <div className="grid grid-cols-3 gap-3">
          <Link
            to="/chart"
            className="rounded-2xl border border-stone-200 bg-white p-4 text-center text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
          >
            Courbe →
          </Link>
          <Link
            to="/measurements"
            className="rounded-2xl border border-stone-200 bg-white p-4 text-center text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
          >
            Mesures →
          </Link>
          <Link
            to="/photos"
            className="rounded-2xl border border-stone-200 bg-white p-4 text-center text-sm font-medium text-stone-700 shadow-sm hover:bg-stone-50"
          >
            Photos →
          </Link>
        </div>
      </div>

      <WeightModal
        open={modalOpen}
        initialWeight={todayWeight}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />
    </main>
  )
}

type WeightCardProps = {
  weightKg: number | null
  delta: number | null
  avg7: number | null
  startWeight: number
  targetWeight: number
  onOpenModal: () => void
}

function WeightCard({
  weightKg,
  delta,
  avg7,
  startWeight,
  targetWeight,
  onOpenModal,
}: WeightCardProps) {
  const losing = targetWeight < startWeight

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
      <p className="text-xs uppercase tracking-wider text-stone-400">
        Poids aujourd'hui
      </p>

      {weightKg !== null ? (
        <>
          <p className="mt-2 text-5xl font-semibold tracking-tight text-stone-900">
            {weightKg.toFixed(1)}
            <span className="ml-1 text-2xl text-stone-400 font-normal">
              kg
            </span>
          </p>
          {delta !== null && (
            <p
              className={`mt-1 text-sm ${
                deltaIsGood(delta, losing)
                  ? 'text-emerald-600'
                  : 'text-rose-600'
              }`}
            >
              {formatDelta(delta)} vs départ
            </p>
          )}
          {avg7 !== null && (
            <p className="mt-0.5 text-sm text-blue-600">
              Moy. 7j : {avg7.toFixed(1)} kg
            </p>
          )}
          <button
            onClick={onOpenModal}
            className="mt-5 w-full rounded-lg border border-stone-300 bg-white px-4 py-3 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            Modifier
          </button>
        </>
      ) : (
        <>
          <p className="mt-2 text-stone-500">Pas encore de pesée aujourd'hui</p>
          <button
            onClick={onOpenModal}
            className="mt-5 w-full rounded-lg bg-stone-900 px-4 py-3 text-white font-medium"
          >
            Saisir la pesée
          </button>
        </>
      )}
    </section>
  )
}

