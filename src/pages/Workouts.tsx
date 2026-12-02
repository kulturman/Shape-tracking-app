import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { useAuth } from '../store/auth'
import { useWorkouts, exerciseProgress } from '../store/workouts'
import type { SeriesInput } from '../store/workouts'
import { WorkoutModal } from '../components/WorkoutModal'
import { EXERCISE_CATEGORIES } from '../lib/exercise-seed'
import type {
  Exercise,
  TrainingType,
  WorkoutSet,
} from '../lib/database.types'

// A group of series for one exercise within a day, ordered by set_number.
type ExerciseGroup = { exerciseId: string; sets: WorkoutSet[] }

type View = 'sessions' | 'exercises'

export function WorkoutsPage() {
  const { session, profile } = useAuth()
  const { exercises, sets, loaded, load, createExercise, saveSession } =
    useWorkouts()
  const [modalOpen, setModalOpen] = useState(false)
  const [modalDate, setModalDate] = useState<string | undefined>(undefined)
  const [modalExerciseId, setModalExerciseId] = useState<string | undefined>(
    undefined,
  )
  const [view, setView] = useState<View>('sessions')

  const userId = session?.user.id

  useEffect(() => {
    if (userId && !loaded) void load(userId)
  }, [userId, loaded, load])

  const exercisesById = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises],
  )

  // Group by day, then by exercise within the day. Days newest-first.
  const sessionsByDate = useMemo(() => {
    const byDate = new Map<string, Map<string, WorkoutSet[]>>()
    for (const s of sets) {
      const byExercise = byDate.get(s.date) ?? new Map<string, WorkoutSet[]>()
      const list = byExercise.get(s.exercise_id) ?? []
      list.push(s)
      byExercise.set(s.exercise_id, list)
      byDate.set(s.date, byExercise)
    }
    return Array.from(byDate.entries())
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .map(([date, byExercise]): [string, ExerciseGroup[]] => {
        const groups = Array.from(byExercise.entries()).map(
          ([exerciseId, exSets]): ExerciseGroup => ({
            exerciseId,
            sets: [...exSets].sort((a, b) => a.set_number - b.set_number),
          }),
        )
        return [date, groups]
      })
  }, [sets])

  // Catalogue: every exercise grouped by category (seed order, then "Autres"),
  // each with a lightweight progress preview.
  const catalogue = useMemo(() => {
    const map = new Map<string, Exercise[]>()
    for (const ex of exercises) {
      const key = ex.category ?? 'Autres'
      const list = map.get(key) ?? []
      list.push(ex)
      map.set(key, list)
    }
    const ordered: { category: string; items: Exercise[] }[] = []
    for (const cat of EXERCISE_CATEGORIES) {
      const items = map.get(cat)
      if (items) ordered.push({ category: cat, items })
    }
    const others = map.get('Autres')
    if (others) ordered.push({ category: 'Autres', items: others })
    return ordered
  }, [exercises])

  if (!profile) return null

  async function handleSave(params: {
    date: string
    exerciseId: string
    series: SeriesInput[]
    trainingType: TrainingType
  }) {
    if (!userId) return
    await saveSession(
      userId,
      params.exerciseId,
      params.date,
      params.series,
      params.trainingType,
    )
  }

  function openModalForDate(date?: string, exerciseId?: string) {
    setModalDate(date)
    setModalExerciseId(exerciseId)
    setModalOpen(true)
  }

  async function handleDeleteGroup(date: string, exerciseId: string) {
    if (!userId) return
    if (!confirm('Supprimer cet exercice de la séance ?')) return
    try {
      // Saving an empty session deletes all series for this exercise/day.
      await saveSession(userId, exerciseId, date, [])
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erreur')
    }
  }

  return (
    <main className="min-h-screen bg-stone-50">
      <div className="mx-auto w-full max-w-lg px-5 py-8 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-semibold text-stone-900">Entraînement</h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openModalForDate(profile.start_date)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-700 font-medium hover:bg-stone-50 transition-colors"
            >
              Séance passée
            </button>
            <button
              type="button"
              onClick={() => openModalForDate(undefined)}
              className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white font-medium hover:bg-stone-800 transition-colors"
            >
              + Ajouter
            </button>
          </div>
        </div>

        <div className="flex rounded-xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => setView('sessions')}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
              view === 'sessions'
                ? 'bg-white text-stone-900 shadow-sm'
                : 'text-stone-500'
            }`}
          >
            Séances
          </button>
          <button
            type="button"
            onClick={() => setView('exercises')}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
              view === 'exercises'
                ? 'bg-white text-stone-900 shadow-sm'
                : 'text-stone-500'
            }`}
          >
            Exercices
          </button>
        </div>

        {!loaded && (
          <p className="text-center text-sm text-stone-400">Chargement…</p>
        )}

        {loaded && view === 'exercises' && (
          <div className="space-y-5">
            {catalogue.map(({ category, items }) => (
              <section key={category}>
                <h2 className="mb-2 text-xs uppercase tracking-wider text-stone-400">
                  {category}
                </h2>
                <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
                  <ul>
                    {items.map((ex) => {
                      const p = exerciseProgress(sets, ex.id)
                      return (
                        <li key={ex.id}>
                          <Link
                            to={`/workouts/${ex.id}`}
                            className="flex items-center justify-between border-b border-stone-100 px-5 py-3 last:border-0 hover:bg-stone-50 transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-stone-900">
                                {ex.name}
                              </p>
                              <p className="text-xs text-stone-500">
                                {p.sessionCount === 0
                                  ? 'Aucune séance'
                                  : `${p.sessionCount} séance${p.sessionCount > 1 ? 's' : ''}`}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 pl-3">
                              {p.lastLoad != null && (
                                <span className="whitespace-nowrap text-sm font-semibold text-stone-900">
                                  {p.lastLoad} kg
                                </span>
                              )}
                              {p.trend && <TrendIcon trend={p.trend} />}
                              <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                strokeWidth={1.8}
                                className="h-4 w-4 text-stone-300"
                              >
                                <path
                                  stroke="currentColor"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  d="M9 5l7 7-7 7"
                                />
                              </svg>
                            </div>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </section>
            ))}
          </div>
        )}

        {loaded && view === 'sessions' && sessionsByDate.length === 0 && (
          <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm">
            <p className="text-sm text-stone-500">
              Aucune séance enregistrée. Commence par ajouter ta première
              performance.
            </p>
          </div>
        )}

        {loaded &&
          view === 'sessions' &&
          sessionsByDate.map(([date, groups]) => (
            <section
              key={date}
              className="rounded-2xl border border-stone-200 bg-white shadow-sm overflow-hidden"
            >
              <header className="flex items-center justify-between border-b border-stone-100 px-5 py-3">
                <h2 className="text-sm font-semibold text-stone-900">
                  {format(parseISO(date), 'EEEE d MMMM yyyy', { locale: fr })}
                </h2>
                <button
                  type="button"
                  onClick={() => openModalForDate(date)}
                  className="text-xs text-stone-500 hover:text-stone-900"
                >
                  + Ajouter
                </button>
              </header>
              <ul>
                {groups.map(({ exerciseId, sets: exSets }) => {
                  const ex = exercisesById.get(exerciseId)
                  const maxLoad = Math.max(...exSets.map((s) => s.max_load_kg))
                  return (
                    <li
                      key={exerciseId}
                      className="flex items-start justify-between border-b border-stone-100 px-5 py-3 last:border-0"
                    >
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          {ex ? (
                            <Link
                              to={`/workouts/${exerciseId}`}
                              className="text-sm font-medium text-stone-900 hover:underline"
                            >
                              {ex.name}
                            </Link>
                          ) : (
                            <span className="text-sm font-medium text-stone-400">
                              Exercice supprimé
                            </span>
                          )}
                          <span className="text-xs text-stone-500">
                            {exSets.length}{' '}
                            {exSets.length > 1 ? 'séries' : 'série'}
                          </span>
                          <TypeBadge type={exSets[0].training_type} />
                        </div>
                        <p className="mt-0.5 text-xs text-stone-500">
                          {exSets
                            .map((s) =>
                              s.reps != null
                                ? `${s.max_load_kg}×${s.reps}`
                                : `${s.max_load_kg}`,
                            )
                            .join(' · ')}
                        </p>
                        {ex?.category && (
                          <span className="text-[10px] uppercase tracking-wider text-stone-400">
                            {ex.category}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 pl-3">
                        <span className="whitespace-nowrap text-sm font-semibold text-stone-900">
                          {maxLoad} kg
                        </span>
                        {ex && (
                          <button
                            type="button"
                            onClick={() => openModalForDate(date, exerciseId)}
                            aria-label="Modifier"
                            className="text-stone-400 hover:text-stone-900 transition-colors"
                          >
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              strokeWidth={1.8}
                              className="h-4 w-4"
                            >
                              <path
                                stroke="currentColor"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M4 20h4l10.5-10.5a2.1 2.1 0 00-3-3L5 17v3zM13.5 7.5l3 3"
                              />
                            </svg>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteGroup(date, exerciseId)}
                          aria-label="Supprimer"
                          className="text-stone-400 hover:text-red-600 transition-colors"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            strokeWidth={1.8}
                            className="h-4 w-4"
                          >
                            <path
                              stroke="currentColor"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M6 7h12M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2m1 0v12a1 1 0 01-1 1H9a1 1 0 01-1-1V7"
                            />
                          </svg>
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
      </div>

      <WorkoutModal
        open={modalOpen}
        exercises={exercises}
        sets={sets}
        minDate={profile.start_date}
        initialDate={modalDate}
        initialExerciseId={modalExerciseId}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        onCreateExercise={(name, category) =>
          createExercise(userId!, name, category)
        }
      />
    </main>
  )
}

function TypeBadge({ type }: { type: TrainingType }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
        type === 'force'
          ? 'bg-stone-900 text-white'
          : 'bg-teal-100 text-teal-800'
      }`}
    >
      {type === 'force' ? 'Force' : 'Hypertrophie'}
    </span>
  )
}

function TrendIcon({ trend }: { trend: 'up' | 'down' | 'flat' }) {
  if (trend === 'flat') {
    return (
      <span className="text-stone-400" aria-label="stable">
        →
      </span>
    )
  }
  const up = trend === 'up'
  return (
    <span
      className={up ? 'text-emerald-600' : 'text-red-600'}
      aria-label={up ? 'en progression' : 'en baisse'}
    >
      {up ? '↑' : '↓'}
    </span>
  )
}
