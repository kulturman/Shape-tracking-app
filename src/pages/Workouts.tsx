import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import { useAuth } from '../store/auth'
import { useWorkouts } from '../store/workouts'
import { WorkoutModal } from '../components/WorkoutModal'
import type { WorkoutSet } from '../lib/database.types'

export function WorkoutsPage() {
  const { session, profile } = useAuth()
  const {
    exercises,
    sets,
    loaded,
    load,
    createExercise,
    upsertSet,
    deleteSet,
  } = useWorkouts()
  const [modalOpen, setModalOpen] = useState(false)
  const [modalDate, setModalDate] = useState<string | undefined>(undefined)

  const userId = session?.user.id

  useEffect(() => {
    if (userId && !loaded) void load(userId)
  }, [userId, loaded, load])

  const exercisesById = useMemo(
    () => new Map(exercises.map((e) => [e.id, e])),
    [exercises],
  )

  const sessionsByDate = useMemo(() => {
    const map = new Map<string, WorkoutSet[]>()
    for (const s of sets) {
      const list = map.get(s.date) ?? []
      list.push(s)
      map.set(s.date, list)
    }
    return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1))
  }, [sets])

  if (!profile) return null

  async function handleSave(params: {
    date: string
    exerciseId: string
    maxLoadKg: number
    reps: number | null
    notes: string | null
  }) {
    if (!userId) return
    await upsertSet(userId, {
      exercise_id: params.exerciseId,
      date: params.date,
      max_load_kg: params.maxLoadKg,
      reps: params.reps,
      notes: params.notes,
    })
  }

  function openModalForDate(date?: string) {
    setModalDate(date)
    setModalOpen(true)
  }

  async function handleDelete(setId: string) {
    if (!confirm('Supprimer cette performance ?')) return
    try {
      await deleteSet(setId)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erreur')
    }
  }

  return (
    <main className="min-h-screen bg-stone-50">
      <div className="mx-auto w-full max-w-lg px-5 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-stone-900">Entraînement</h1>
          <button
            type="button"
            onClick={() => openModalForDate(undefined)}
            className="rounded-lg bg-stone-900 px-4 py-2 text-sm text-white font-medium hover:bg-stone-800 transition-colors"
          >
            + Ajouter
          </button>
        </div>

        {!loaded && (
          <p className="text-center text-sm text-stone-400">Chargement…</p>
        )}

        {loaded && sessionsByDate.length === 0 && (
          <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center shadow-sm">
            <p className="text-sm text-stone-500">
              Aucune séance enregistrée. Commence par ajouter ta première
              performance.
            </p>
          </div>
        )}

        {loaded &&
          sessionsByDate.map(([date, daySets]) => (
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
                {daySets.map((s) => {
                  const ex = exercisesById.get(s.exercise_id)
                  return (
                    <li
                      key={s.id}
                      className="flex items-center justify-between border-b border-stone-100 px-5 py-3 last:border-0"
                    >
                      <div>
                        <div className="flex items-baseline gap-2">
                          {ex ? (
                            <Link
                              to={`/workouts/${s.exercise_id}`}
                              className="text-sm font-medium text-stone-900 hover:underline"
                            >
                              {ex.name}
                            </Link>
                          ) : (
                            <span className="text-sm font-medium text-stone-400">
                              Exercice supprimé
                            </span>
                          )}
                          {s.reps != null && (
                            <span className="text-xs text-stone-500">
                              × {s.reps}
                            </span>
                          )}
                        </div>
                        {ex?.category && (
                          <span className="text-[10px] uppercase tracking-wider text-stone-400">
                            {ex.category}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold text-stone-900">
                          {s.max_load_kg} kg
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDelete(s.id)}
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
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
        onCreateExercise={(name, category) =>
          createExercise(userId!, name, category)
        }
      />
    </main>
  )
}
