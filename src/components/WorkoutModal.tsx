import { useEffect, useMemo, useState } from 'react'
import { format } from 'date-fns'
import type { Exercise, WorkoutSet } from '../lib/database.types'
import { EXERCISE_CATEGORIES } from '../lib/exercise-seed'

type Props = {
  open: boolean
  exercises: Exercise[]
  sets: WorkoutSet[]
  minDate: string
  initialDate?: string
  onClose: () => void
  onSave: (params: {
    date: string
    exerciseId: string
    maxLoadKg: number
    reps: number | null
    notes: string | null
  }) => Promise<void>
  onCreateExercise: (
    name: string,
    category: string | null,
  ) => Promise<Exercise>
}

export function WorkoutModal({
  open,
  exercises,
  sets,
  minDate,
  initialDate,
  onClose,
  onSave,
  onCreateExercise,
}: Props) {
  const today = format(new Date(), 'yyyy-MM-dd')

  const [date, setDate] = useState(today)
  const [exerciseId, setExerciseId] = useState<string>('')
  const [newExerciseName, setNewExerciseName] = useState('')
  const [newExerciseCategory, setNewExerciseCategory] = useState<string>('')
  const [load, setLoad] = useState('')
  const [reps, setReps] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isCreatingNew = exerciseId === '__new__'

  const grouped = useMemo(() => {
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

  useEffect(() => {
    if (!open) return
    setDate(initialDate ?? today)
    setExerciseId(exercises[0]?.id ?? '__new__')
    setNewExerciseName('')
    setNewExerciseCategory('')
    setLoad('')
    setReps('')
    setError(null)
  }, [open, initialDate, exercises, today])

  const existing = useMemo(() => {
    if (!exerciseId || isCreatingNew) return undefined
    return sets.find((s) => s.exercise_id === exerciseId && s.date === date)
  }, [sets, exerciseId, date, isCreatingNew])

  useEffect(() => {
    if (!open) return
    if (existing) {
      setLoad(String(existing.max_load_kg))
      setReps(existing.reps != null ? String(existing.reps) : '')
    } else {
      setLoad('')
      setReps('')
    }
  }, [open, existing])

  if (!open) return null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (date > today) {
      setError('Tu ne peux pas saisir une date future')
      return
    }
    if (date < minDate) {
      setError(`Date avant le début du suivi (${minDate})`)
      return
    }

    const loadNum = Number(load)
    if (!Number.isFinite(loadNum) || loadNum < 0) {
      setError('Charge invalide')
      return
    }

    let repsNum: number | null = null
    if (reps !== '') {
      const r = Number(reps)
      if (!Number.isInteger(r) || r <= 0) {
        setError('Répétitions invalides')
        return
      }
      repsNum = r
    }

    setSubmitting(true)
    setError(null)
    try {
      let finalId = exerciseId
      if (isCreatingNew) {
        const name = newExerciseName.trim()
        if (!name) {
          setError("Donne un nom à l'exercice")
          setSubmitting(false)
          return
        }
        const ex = await onCreateExercise(name, newExerciseCategory || null)
        finalId = ex.id
      }
      await onSave({
        date,
        exerciseId: finalId,
        maxLoadKg: loadNum,
        reps: repsNum,
        notes: null,
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm px-4 py-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-bold text-stone-900">
          {existing ? 'Modifier la performance' : 'Ajouter un exercice'}
        </h2>
        <p className="mt-1 text-sm text-stone-500">
          Charge max portée sur l'exercice
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1.5">
              Date
            </label>
            <input
              type="date"
              required
              min={minDate}
              max={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-xl border-2 border-stone-200 bg-stone-50 px-4 py-3 text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1.5">
              Exercice
            </label>
            <select
              value={exerciseId}
              onChange={(e) => setExerciseId(e.target.value)}
              className="w-full rounded-xl border-2 border-stone-200 bg-stone-50 px-4 py-3 text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none transition-colors"
            >
              {grouped.map(({ category, items }) => (
                <optgroup key={category} label={category}>
                  {items.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))}
                </optgroup>
              ))}
              <option value="__new__">+ Nouvel exercice…</option>
            </select>
            {isCreatingNew && (
              <div className="mt-2 space-y-2">
                <input
                  type="text"
                  autoFocus
                  required
                  placeholder="Nom (ex: Développé couché)"
                  value={newExerciseName}
                  onChange={(e) => setNewExerciseName(e.target.value)}
                  className="w-full rounded-xl border-2 border-stone-200 bg-stone-50 px-4 py-3 text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none transition-colors"
                />
                <select
                  value={newExerciseCategory}
                  onChange={(e) => setNewExerciseCategory(e.target.value)}
                  className="w-full rounded-xl border-2 border-stone-200 bg-stone-50 px-4 py-3 text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none transition-colors"
                >
                  <option value="">Catégorie (optionnel)…</option>
                  {EXERCISE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1.5">
                Charge (kg)
              </label>
              <input
                type="number"
                step="any"
                min={0}
                required
                inputMode="decimal"
                placeholder="—"
                value={load}
                onChange={(e) => setLoad(e.target.value)}
                className="w-full rounded-xl border-2 border-stone-200 bg-stone-50 px-4 py-3 text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-600 mb-1.5">
                Reps <span className="text-stone-400">(opt.)</span>
              </label>
              <input
                type="number"
                step="1"
                min={1}
                inputMode="numeric"
                placeholder="—"
                value={reps}
                onChange={(e) => setReps(e.target.value)}
                className="w-full rounded-xl border-2 border-stone-200 bg-stone-50 px-4 py-3 text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none transition-colors"
              />
            </div>
          </div>

          {existing && (
            <p className="text-xs text-stone-500">
              Une saisie existe déjà pour cet exercice à cette date, elle sera
              écrasée.
            </p>
          )}

          {error && <p className="text-sm text-red-600 text-center">{error}</p>}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-stone-300 bg-white px-4 py-3.5 text-stone-700 font-medium hover:bg-stone-50 transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-stone-900 px-4 py-3.5 text-white font-semibold disabled:opacity-50 hover:bg-stone-800 transition-colors"
            >
              {submitting ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
