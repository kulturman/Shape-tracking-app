import { useState } from 'react'
import { DotRating } from './DotRating'

type Values = {
  mood: number | null
  energy: number | null
  sleep_quality: number | null
  sleep_hours: number | null
}

type Props = {
  initial: Values
  onSave: (values: Values) => Promise<void>
}

export function WellnessCard({ initial, onSave }: Props) {
  const [mood, setMood] = useState<number | null>(initial.mood)
  const [energy, setEnergy] = useState<number | null>(initial.energy)
  const [sleepQuality, setSleepQuality] = useState<number | null>(
    initial.sleep_quality,
  )
  const [sleepHours, setSleepHours] = useState(
    initial.sleep_hours !== null ? String(initial.sleep_hours) : '',
  )
  const [submitting, setSubmitting] = useState(false)
  const [saved, setSaved] = useState(false)

  const hasChanges =
    mood !== initial.mood ||
    energy !== initial.energy ||
    sleepQuality !== initial.sleep_quality ||
    (sleepHours !== '' ? Number(sleepHours) : null) !== initial.sleep_hours

  async function handleSave() {
    setSubmitting(true)
    setSaved(false)
    try {
      await onSave({
        mood,
        energy,
        sleep_quality: sleepQuality,
        sleep_hours: sleepHours !== '' ? Number(sleepHours) : null,
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm space-y-5">
      <p className="text-xs uppercase tracking-wider text-stone-400">
        Humeur / Énergie / Sommeil
      </p>

      <div className="space-y-4">
        <Row label="Humeur" value={mood} onChange={setMood} disabled={submitting} />
        <Row
          label="Énergie"
          value={energy}
          onChange={setEnergy}
          disabled={submitting}
        />
        <Row
          label="Sommeil"
          value={sleepQuality}
          onChange={setSleepQuality}
          disabled={submitting}
        />

        <div className="flex items-center justify-between">
          <span className="text-sm text-stone-600 w-20">Heures</span>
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

      <button
        onClick={handleSave}
        disabled={submitting || !hasChanges}
        className="w-full rounded-lg bg-stone-900 px-4 py-3 text-white font-medium disabled:opacity-50"
      >
        {submitting
          ? 'Enregistrement…'
          : saved
            ? 'Enregistré ✓'
            : 'Valider journée'}
      </button>
    </section>
  )
}

function Row({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string
  value: number | null
  onChange: (v: number) => void
  disabled?: boolean
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-stone-600 w-20">{label}</span>
      <DotRating value={value} onChange={onChange} disabled={disabled} />
    </div>
  )
}
