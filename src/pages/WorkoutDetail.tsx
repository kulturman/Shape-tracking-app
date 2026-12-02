import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'
import { useAuth } from '../store/auth'
import { TRAINING_TYPES, type TrainingType } from '../lib/database.types'
import {
  useWorkouts,
  sessionsForExercise,
  exerciseRecords,
} from '../store/workouts'

export function WorkoutDetailPage() {
  const { exerciseId } = useParams<{ exerciseId: string }>()
  const { session } = useAuth()
  const { exercises, sets, loaded, load } = useWorkouts()

  const userId = session?.user.id

  // Progress is only meaningful within one training goal: a heavy force day
  // and a lighter hypertrophy day must not be compared.
  const [filter, setFilter] = useState<'all' | TrainingType>('all')

  useEffect(() => {
    if (userId && !loaded) void load(userId)
  }, [userId, loaded, load])

  const exercise = useMemo(
    () => exercises.find((e) => e.id === exerciseId),
    [exercises, exerciseId],
  )

  const visibleSets = useMemo(
    () => (filter === 'all' ? sets : sets.filter((s) => s.training_type === filter)),
    [sets, filter],
  )

  // One summary per day (oldest first), with maxLoad and volume.
  const history = useMemo(
    () => (exerciseId ? sessionsForExercise(visibleSets, exerciseId) : []),
    [visibleSets, exerciseId],
  )

  // All-time personal records for this exercise (within the selected filter).
  const records = useMemo(
    () => (exerciseId ? exerciseRecords(visibleSets, exerciseId) : null),
    [visibleSets, exerciseId],
  )

  const chartData = useMemo(
    () =>
      history.map((s) => ({
        date: s.date,
        label: format(parseISO(s.date), 'd MMM', { locale: fr }),
        load: s.maxLoad,
        volume: s.volume,
      })),
    [history],
  )

  // Only draw the volume curve if at least one session has a real volume
  // (reps entered). Otherwise it would be a flat line at zero.
  const hasVolume = useMemo(
    () => chartData.some((d) => d.volume > 0),
    [chartData],
  )

  const loadDomain = useMemo(() => {
    if (chartData.length === 0) return [0, 10] as const
    const loads = chartData.map((d) => d.load)
    const min = Math.floor(Math.min(...loads) - 5)
    const max = Math.ceil(Math.max(...loads) + 5)
    return [Math.max(0, min), max] as const
  }, [chartData])

  const stats = useMemo(() => {
    if (history.length === 0) return null
    const max = Math.max(...history.map((s) => s.maxLoad))
    const latest = history[history.length - 1]
    const previous =
      history.length >= 2 ? history[history.length - 2] : undefined
    const delta = previous ? latest.maxLoad - previous.maxLoad : null
    return { max, latest, previous, delta }
  }, [history])

  if (!loaded) {
    return (
      <main className="min-h-screen bg-stone-50">
        <div className="mx-auto w-full max-w-lg px-5 py-8">
          <p className="text-center text-sm text-stone-400">Chargement…</p>
        </div>
      </main>
    )
  }

  if (!exercise) {
    return (
      <main className="min-h-screen bg-stone-50">
        <div className="mx-auto w-full max-w-lg px-5 py-8 space-y-4">
          <Link to="/workouts" className="text-sm text-stone-500 hover:underline">
            ← Retour
          </Link>
          <p className="text-center text-sm text-stone-400">
            Exercice introuvable
          </p>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-stone-50">
      <div className="mx-auto w-full max-w-lg px-5 py-8 space-y-6">
        <div>
          <Link
            to="/workouts"
            className="text-sm text-stone-500 hover:underline"
          >
            ← Retour
          </Link>
          <h1 className="mt-2 text-xl font-semibold text-stone-900">
            {exercise.name}
          </h1>
          {exercise.category && (
            <p className="text-xs uppercase tracking-wider text-stone-400">
              {exercise.category}
            </p>
          )}
        </div>

        <div
          role="radiogroup"
          aria-label="Filtrer par objectif"
          className="flex rounded-xl bg-stone-100 p-1"
        >
          {[{ value: 'all' as const, label: 'Tout' }, ...TRAINING_TYPES].map(
            ({ value, label }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={filter === value}
                onClick={() => setFilter(value)}
                className={`flex-1 rounded-lg py-2 text-sm font-medium transition-colors ${
                  filter === value
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-500'
                }`}
              >
                {label}
              </button>
            ),
          )}
        </div>

        {stats && (
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Dernier" value={`${stats.latest.maxLoad} kg`} />
            <Stat
              label="Δ précédent"
              value={
                stats.delta === null
                  ? '—'
                  : `${stats.delta > 0 ? '+' : ''}${stats.delta.toFixed(1)} kg`
              }
              tone={
                stats.delta === null
                  ? 'neutral'
                  : stats.delta > 0
                    ? 'positive'
                    : stats.delta < 0
                      ? 'negative'
                      : 'neutral'
              }
            />
            <Stat label="Record" value={`${stats.max} kg`} />
          </div>
        )}

        {records && (
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-stone-900">Records</h2>
              <span className="text-xs text-stone-500">
                Meilleur volume : {records.maxVolume.toFixed(0)} kg·rep
              </span>
            </div>
            {records.bestByReps.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {records.bestByReps.map(({ reps, load }) => (
                  <span
                    key={reps}
                    className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs text-stone-700"
                  >
                    <span className="font-semibold text-stone-900">{load} kg</span>{' '}
                    × {reps}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-stone-400">
                Saisis les répétitions pour voir tes records par rep-range.
              </p>
            )}
          </div>
        )}

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          {chartData.length === 0 ? (
            <p className="py-12 text-center text-sm text-stone-400">
              Aucune performance enregistrée
            </p>
          ) : chartData.length === 1 ? (
            <p className="py-12 text-center text-sm text-stone-400">
              Une seule séance — ajoutes-en une autre pour voir la courbe
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart
                data={chartData}
                margin={{ top: 5, right: 10, left: -10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: '#78716c' }}
                  tickLine={false}
                  axisLine={{ stroke: '#d6d3d1' }}
                />
                <YAxis
                  yAxisId="load"
                  domain={loadDomain}
                  tick={{ fontSize: 12, fill: '#78716c' }}
                  tickLine={false}
                  axisLine={{ stroke: '#d6d3d1' }}
                  unit=" kg"
                />
                {hasVolume && (
                  <YAxis
                    yAxisId="volume"
                    orientation="right"
                    tick={{ fontSize: 12, fill: '#a8a29e' }}
                    tickLine={false}
                    axisLine={{ stroke: '#e7e5e4' }}
                  />
                )}
                <Tooltip
                  formatter={(value, name) =>
                    name === 'Volume'
                      ? [`${Number(value).toFixed(0)} kg·rep`, 'Volume']
                      : [`${Number(value).toFixed(1)} kg`, 'Charge max']
                  }
                  labelFormatter={(label) => String(label)}
                  contentStyle={{
                    borderRadius: '0.5rem',
                    border: '1px solid #d6d3d1',
                    fontSize: '0.875rem',
                  }}
                />
                <Legend
                  wrapperStyle={{ fontSize: '0.75rem', paddingTop: '0.5rem' }}
                />
                <Line
                  yAxisId="load"
                  name="Charge max"
                  type="monotone"
                  dataKey="load"
                  stroke="#1c1917"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#1c1917' }}
                  activeDot={{ r: 5 }}
                />
                {hasVolume && (
                  <Line
                    yAxisId="volume"
                    name="Volume"
                    type="monotone"
                    dataKey="volume"
                    stroke="#0d9488"
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    dot={{ r: 2, fill: '#0d9488' }}
                    activeDot={{ r: 4 }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {history.length > 0 && (
          <div className="rounded-2xl border border-stone-200 bg-white shadow-sm overflow-hidden">
            <header className="border-b border-stone-100 px-5 py-3">
              <h2 className="text-sm font-semibold text-stone-900">
                Historique ({history.length})
              </h2>
            </header>
            <ul>
              {[...history].reverse().map((s, idx, arr) => {
                const prev = arr[idx + 1]
                const delta = prev ? s.maxLoad - prev.maxLoad : null
                return (
                  <li
                    key={s.date}
                    className="border-b border-stone-100 px-5 py-3 last:border-0"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-stone-900">
                        {format(parseISO(s.date), 'd MMM yyyy', { locale: fr })}
                        {filter === 'all' && (
                          <span className="ml-2 text-[10px] font-medium uppercase tracking-wider text-stone-400">
                            {s.trainingType === 'force' ? 'Force' : 'Hypertrophie'}
                          </span>
                        )}
                      </p>
                      <div className="flex items-baseline gap-3">
                        {delta !== null && delta !== 0 && (
                          <span
                            className={`text-xs font-medium ${
                              delta > 0 ? 'text-emerald-600' : 'text-red-600'
                            }`}
                          >
                            {delta > 0 ? '+' : ''}
                            {delta.toFixed(1)}
                          </span>
                        )}
                        <span className="text-sm font-semibold text-stone-900">
                          {s.maxLoad} kg
                        </span>
                      </div>
                    </div>
                    <p className="mt-1 text-xs text-stone-500">
                      {s.sets
                        .map((set) =>
                          set.reps != null
                            ? `${set.max_load_kg}×${set.reps}`
                            : `${set.max_load_kg}`,
                        )
                        .join(' · ')}
                      {s.volume > 0 && (
                        <span className="text-stone-400">
                          {' '}
                          — vol. {s.volume.toFixed(0)} kg·rep
                        </span>
                      )}
                    </p>
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </div>
    </main>
  )
}

function Stat({
  label,
  value,
  tone = 'neutral',
}: {
  label: string
  value: string
  tone?: 'neutral' | 'positive' | 'negative'
}) {
  const color =
    tone === 'positive'
      ? 'text-emerald-600'
      : tone === 'negative'
        ? 'text-red-600'
        : 'text-stone-900'
  return (
    <div className="rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-sm">
      <p className="text-[10px] uppercase tracking-wider text-stone-400">
        {label}
      </p>
      <p className={`mt-1 text-lg font-semibold ${color}`}>{value}</p>
    </div>
  )
}
