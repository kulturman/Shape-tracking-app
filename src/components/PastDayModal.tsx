import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import type { Entry } from '../lib/database.types'
import { DotRating } from './DotRating'
import { useSyncOnChange } from '../lib/use-sync-on-change'

type EntryUpdate = {
  weight_kg?: number | null
  mood?: number | null
  energy?: number | null
  sleep_quality?: number | null
  sleep_hours?: number | null
}

type Props = {
  open: boolean
  entries: Entry[]
  minDate: string
  onClose: () => void
  onSave: (date: string, values: EntryUpdate) => Promise<void>
}

export function PastDayModal({
  open,
  entries,
  minDate,
  onClose,
  onSave,
}: Props) {
  const today = format(new Date(), 'yyyy-MM-dd')
  const yesterday = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - 1)
    return format(d, 'yyyy-MM-dd')
  }, [])

  const [date, setDate] = useState(yesterday)
  const [weight, setWeight] = useState('')
  const [mood, setMood] = useState<number | null>(null)
  const [energy, setEnergy] = useState<number | null>(null)
  const [sleepQuality, setSleepQuality] = useState<number | null>(null)
  const [sleepHours, setSleepHours] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const existing = useMemo(
    () => entries.find((e) => e.date === date),
    [entries, date],
  )

  useSyncOnChange([open, yesterday], () => {
    if (!open) return
    setDate(yesterday)
    setError(null)
  })

  useSyncOnChange([open, existing], () => {
    if (!open) return
    setWeight(existing?.weight_kg !== undefined && existing?.weight_kg !== null
      ? String(existing.weight_kg)
      : '')
    setMood(existing?.mood ?? null)
    setEnergy(existing?.energy ?? null)
    setSleepQuality(existing?.sleep_quality ?? null)
    setSleepHours(existing?.sleep_hours !== undefined && existing?.sleep_hours !== null
      ? String(existing.sleep_hours)
      : '')
  })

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

    const values: EntryUpdate = {
      mood,
      energy,
      sleep_quality: sleepQuality,
      sleep_hours: sleepHours !== '' ? Number(sleepHours) : null,
    }

    if (weight !== '') {
      const num = Number(weight)
      if (!Number.isFinite(num) || num <= 0) {
        setError('Entre un poids valide')
        return
      }
      values.weight_kg = num
    } else {
      values.weight_kg = null
    }

    setSubmitting(true)
    setError(null)
    try {
      await onSave(date, values)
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
          Saisir un jour passé
        </h2>
        <p className="mt-1 text-sm text-stone-500">
          {existing
            ? 'Une saisie existe déjà pour ce jour, tu peux la modifier'
            : 'Renseigne les données pour le jour choisi'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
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
              Poids (kg)
            </label>
            <input
              type="number"
              step="any"
              min={20}
              max={300}
              inputMode="decimal"
              placeholder="—"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              className="w-full rounded-xl border-2 border-stone-200 bg-stone-50 px-4 py-3 text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-3 rounded-xl border border-stone-200 p-4">
            <p className="text-xs uppercase tracking-wider text-stone-400">
              Bien-être
            </p>
            <Row
              emoji="😊"
              label="Humeur"
              value={mood}
              onChange={setMood}
              color="amber"
              disabled={submitting}
            />
            <Row
              emoji="⚡"
              label="Énergie"
              value={energy}
              onChange={setEnergy}
              color="orange"
              disabled={submitting}
            />
            <Row
              emoji="😴"
              label="Sommeil"
              value={sleepQuality}
              onChange={setSleepQuality}
              color="indigo"
              disabled={submitting}
            />
            <div className="flex items-center justify-between">
              <span className="text-sm text-stone-600">
                <span className="mr-2">🕐</span>Heures
              </span>
              <input
                type="number"
                step="0.5"
                min={0}
                max={24}
                inputMode="decimal"
                placeholder="—"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                disabled={submitting}
                className="w-20 rounded-lg border border-stone-300 px-3 py-1.5 text-center text-sm text-stone-900 focus:border-stone-900 focus:outline-none disabled:opacity-50"
              />
            </div>
          </div>

          {error && <p className="text-sm text-red-600 text-center">{error}</p>}

          <div className="flex gap-3">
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

function Row({
  emoji,
  label,
  value,
  onChange,
  color,
  disabled,
}: {
  emoji: string
  label: string
  value: number | null
  onChange: (v: number) => void
  color: 'amber' | 'orange' | 'indigo'
  disabled?: boolean
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-stone-600">
        <span className="mr-2">{emoji}</span>
        {label}
      </span>
      <DotRating value={value} onChange={onChange} color={color} disabled={disabled} />
    </div>
  )
}
