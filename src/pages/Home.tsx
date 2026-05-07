import { useEffect, useMemo, useState } from 'react'
import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import { useAuth } from '../store/auth'
import { useEntries, entryForDate } from '../store/entries'
import { WeightModal } from '../components/WeightModal'
import { PastDayModal } from '../components/PastDayModal'
import { WellnessCard } from '../components/WellnessCard'
import { deltaIsGood, formatDelta } from '../lib/weight'

const TARGET_DURATION_DAYS = 360

export function HomePage() {
  const { session, profile } = useAuth()
  const { entries, loaded, load, upsertForDate } = useEntries()
  const [modalOpen, setModalOpen] = useState(false)
  const [pastModalOpen, setPastModalOpen] = useState(false)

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
  const progress = Math.min(
    100,
    Math.max(0, (Math.max(1, dayNumber) / TARGET_DURATION_DAYS) * 100),
  )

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
      <div className="mx-auto w-full max-w-md px-5 py-6 space-y-5">
        <header className="space-y-3">
          <div>
            <p className="text-sm text-stone-500">Bonjour</p>
            <h1 className="text-2xl font-bold tracking-tight text-stone-900">
              {profile.display_name}
            </h1>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-stone-500">
              <span>Jour {Math.max(1, dayNumber)}</span>
              <span>~{TARGET_DURATION_DAYS} jours</span>
            </div>
            <div className="h-2 rounded-full bg-stone-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-stone-800 to-stone-600 transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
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

        <button
          type="button"
          onClick={() => setPastModalOpen(true)}
          className="w-full rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-medium text-stone-700 hover:bg-stone-100 transition-colors"
        >
          📅 Saisir un jour passé
        </button>
      </div>

      <WeightModal
        open={modalOpen}
        initialWeight={todayWeight}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />

      <PastDayModal
        open={pastModalOpen}
        entries={entries}
        minDate={profile.start_date}
        onClose={() => setPastModalOpen(false)}
        onSave={async (date, values) => {
          if (!userId) return
          await upsertForDate(userId, date, values)
        }}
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
    <section className="rounded-2xl bg-stone-900 p-6 shadow-lg">
      <p className="text-xs uppercase tracking-wider text-stone-400">
        Poids aujourd'hui
      </p>

      {weightKg !== null ? (
        <>
          <p className="mt-2 text-5xl font-bold tracking-tight text-white">
            {weightKg.toFixed(1)}
            <span className="ml-1 text-2xl text-stone-400 font-normal">
              kg
            </span>
          </p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {delta !== null && (
              <p
                className={`text-sm font-medium ${
                  deltaIsGood(delta, losing)
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                {formatDelta(delta)} vs départ
              </p>
            )}
            {avg7 !== null && (
              <p className="text-sm text-blue-400">
                Moy. 7j : {avg7.toFixed(1)} kg
              </p>
            )}
          </div>
          <button
            onClick={onOpenModal}
            className="mt-5 w-full rounded-lg border border-stone-600 bg-stone-800 px-4 py-3 text-sm font-medium text-stone-200 hover:bg-stone-700 transition-colors"
          >
            Modifier la pesée
          </button>
        </>
      ) : (
        <>
          <p className="mt-3 text-stone-400">Pas encore de pesée aujourd'hui</p>
          <button
            onClick={onOpenModal}
            className="mt-5 w-full rounded-lg bg-white px-4 py-3 text-stone-900 font-semibold hover:bg-stone-100 transition-colors"
          >
            Saisir la pesée
          </button>
        </>
      )}
    </section>
  )
}
