import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import type {
  Exercise,
  TrainingType,
  WorkoutSet,
} from '../lib/database.types'
import { TRAINING_TYPES } from '../lib/database.types'
import type { SeriesInput } from '../store/workouts'
import { EXERCISE_CATEGORIES } from '../lib/exercise-seed'
import { useSyncOnChange } from '../lib/use-sync-on-change'

// Editable series row: strings while typing, parsed on submit.
type SeriesDraft = { load: string; reps: string }

const emptyRow = (): SeriesDraft => ({ load: '', reps: '' })

type Props = {
  open: boolean
  exercises: Exercise[]
  sets: WorkoutSet[]
  minDate: string
  initialDate?: string
  // Preselect an exercise (used to edit an existing exercise/day entry).
  initialExerciseId?: string
  onClose: () => void
  onSave: (params: {
    date: string
    exerciseId: string
    series: SeriesInput[]
    trainingType: TrainingType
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
  initialExerciseId,
  onClose,
  onSave,
  onCreateExercise,
}: Props) {
  const today = format(new Date(), 'yyyy-MM-dd')

  const [date, setDate] = useState(today)
  const [exerciseId, setExerciseId] = useState<string>('')
  const [newExerciseName, setNewExerciseName] = useState('')
  const [newExerciseCategory, setNewExerciseCategory] = useState<string>('')
  const [rows, setRows] = useState<SeriesDraft[]>([emptyRow()])
  // Sticky across exercises of one modal session; overridden when editing.
  const [trainingType, setTrainingType] = useState<TrainingType>('force')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Name of the last exercise saved this session, for the "✓ … ajouté" hint.
  const [savedHint, setSavedHint] = useState<string | null>(null)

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

  useSyncOnChange([open, initialDate, initialExerciseId, exercises, today], () => {
    if (!open) return
    setDate(initialDate ?? today)
    setExerciseId(initialExerciseId ?? exercises[0]?.id ?? '__new__')
    setNewExerciseName('')
    setNewExerciseCategory('')
    setError(null)
    setSavedHint(null)
  })

  // Existing series for the chosen exercise/day, ordered by set_number.
  const existing = useMemo(() => {
    if (!exerciseId || isCreatingNew) return []
    return sets
      .filter((s) => s.exercise_id === exerciseId && s.date === date)
      .sort((a, b) => a.set_number - b.set_number)
  }, [sets, exerciseId, date, isCreatingNew])

  // Prefill the rows from the existing session, or start with one blank row.
  useSyncOnChange([open, existing], () => {
    if (!open) return
    if (existing.length > 0) {
      setTrainingType(existing[0].training_type)
      setRows(
        existing.map((s) => ({
          load: String(s.max_load_kg),
          reps: s.reps != null ? String(s.reps) : '',
        })),
      )
    } else {
      setRows([emptyRow()])
    }
  })

  if (!open) return null

  function updateRow(index: number, patch: Partial<SeriesDraft>) {
    setRows((rs) => rs.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  }

  // A new series starts with the previous series' load (it's usually the
  // same). It stays a normal editable field, so a different load is just typed
  // over. Reps are not copied: they typically drop from set to set.
  function addRow() {
    setRows((rs) => [...rs, { ...emptyRow(), load: rs[rs.length - 1]?.load ?? '' }])
  }

  function removeRow(index: number) {
    setRows((rs) => (rs.length === 1 ? rs : rs.filter((_, i) => i !== index)))
  }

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

    // Parse and validate every non-empty row. A row is "empty" when both
    // fields are blank — we drop it silently so a stray blank line is fine.
    const series: SeriesInput[] = []
    for (const row of rows) {
      if (row.load === '' && row.reps === '') continue

      const loadNum = Number(row.load)
      if (!Number.isFinite(loadNum) || loadNum < 0) {
        setError('Charge invalide sur une série')
        return
      }

      if (row.reps === '') {
        setError('Répétitions manquantes sur une série')
        return
      }
      const repsNum = Number(row.reps)
      if (!Number.isInteger(repsNum) || repsNum <= 0) {
        setError('Répétitions invalides sur une série')
        return
      }

      series.push({ max_load_kg: loadNum, reps: repsNum, notes: null })
    }

    if (series.length === 0) {
      setError('Ajoute au moins une série')
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      let finalId = exerciseId
      let savedName = ''
      if (isCreatingNew) {
        const name = newExerciseName.trim()
        if (!name) {
          setError("Donne un nom à l'exercice")
          setSubmitting(false)
          return
        }
        const ex = await onCreateExercise(name, newExerciseCategory || null)
        finalId = ex.id
        savedName = ex.name
      } else {
        savedName = exercises.find((e) => e.id === finalId)?.name ?? ''
      }
      await onSave({ date, exerciseId: finalId, series, trainingType })

      // Keep the modal open on the same date so several exercises can be
      // logged for one session (past or present). Reset to a fresh exercise.
      setSavedHint(savedName)
      setNewExerciseName('')
      setNewExerciseCategory('')
      setExerciseId(exercises[0]?.id ?? '__new__')
      setRows([emptyRow()])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue')
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass =
    'w-full rounded-xl border-2 border-stone-200 bg-stone-50 px-4 py-3 text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none transition-colors'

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
          {existing.length > 0 ? 'Modifier la séance' : 'Ajouter un exercice'}
        </h2>
        <p className="mt-1 text-sm text-stone-500">
          Une ligne par série (charge et reps)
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
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-600 mb-1.5">
              Exercice
            </label>
            <select
              value={exerciseId}
              onChange={(e) => setExerciseId(e.target.value)}
              className={inputClass}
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
                  className={inputClass}
                />
                <select
                  value={newExerciseCategory}
                  onChange={(e) => setNewExerciseCategory(e.target.value)}
                  className={inputClass}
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

          <div>
            <span className="block text-xs font-medium text-stone-600 mb-1.5">
              Objectif
            </span>
            <div
              role="radiogroup"
              aria-label="Objectif"
              className="flex rounded-xl bg-stone-100 p-1"
            >
              {TRAINING_TYPES.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={trainingType === value}
                  onClick={() => setTrainingType(value)}
                  className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
                    trainingType === value
                      ? 'bg-white text-stone-900 shadow-sm'
                      : 'text-stone-500'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-stone-600">
              Séries
            </label>
            {rows.map((row, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-5 text-center text-xs font-medium text-stone-400">
                  {i + 1}
                </span>
                <input
                  type="number"
                  step="any"
                  min={0}
                  inputMode="decimal"
                  placeholder="kg"
                  value={row.load}
                  onChange={(e) => updateRow(i, { load: e.target.value })}
                  className={inputClass}
                  aria-label={`Charge série ${i + 1}`}
                />
                <span className="text-stone-300">×</span>
                <input
                  type="number"
                  step="1"
                  min={1}
                  inputMode="numeric"
                  placeholder="reps"
                  value={row.reps}
                  onChange={(e) => updateRow(i, { reps: e.target.value })}
                  className={inputClass}
                  aria-label={`Répétitions série ${i + 1}`}
                />
                <button
                  type="button"
                  onClick={() => removeRow(i)}
                  disabled={rows.length === 1}
                  aria-label={`Supprimer série ${i + 1}`}
                  className="shrink-0 text-stone-400 hover:text-red-600 disabled:opacity-30 disabled:hover:text-stone-400 transition-colors"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    strokeWidth={1.8}
                    className="h-5 w-5"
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
            ))}
            <button
              type="button"
              onClick={addRow}
              className="w-full rounded-xl border-2 border-dashed border-stone-200 px-4 py-2.5 text-sm text-stone-500 hover:border-stone-400 hover:text-stone-700 transition-colors"
            >
              + Ajouter une série
            </button>
          </div>

          {existing.length > 0 && (
            <p className="text-xs text-stone-500">
              Une séance existe déjà pour cet exercice à cette date, elle sera
              remplacée.
            </p>
          )}

          {savedHint && (
            <p className="rounded-lg bg-emerald-50 px-3 py-2 text-center text-sm text-emerald-700">
              ✓ {savedHint} enregistré — ajoute un autre exercice ou termine.
            </p>
          )}

          {error && <p className="text-sm text-red-600 text-center">{error}</p>}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-stone-300 bg-white px-4 py-3.5 text-stone-700 font-medium hover:bg-stone-50 transition-colors"
            >
              {savedHint ? 'Terminer' : 'Annuler'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-stone-900 px-4 py-3.5 text-white font-semibold disabled:opacity-50 hover:bg-stone-800 transition-colors"
            >
              {submitting
                ? 'Enregistrement…'
                : savedHint
                  ? 'Ajouter cet exercice'
                  : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
