import { useEffect, useMemo } from 'react'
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
} from 'recharts'
import { useAuth } from '../store/auth'
import { useWorkouts, setsForExercise } from '../store/workouts'

export function WorkoutDetailPage() {
  const { exerciseId } = useParams<{ exerciseId: string }>()
  const { session } = useAuth()
  const { exercises, sets, loaded, load } = useWorkouts()

  const userId = session?.user.id

  useEffect(() => {
    if (userId && !loaded) void load(userId)
  }, [userId, loaded, load])

  const exercise = useMemo(
    () => exercises.find((e) => e.id === exerciseId),
    [exercises, exerciseId],
  )

  const history = useMemo(
    () => (exerciseId ? setsForExercise(sets, exerciseId) : []),
    [sets, exerciseId],
  )

  const chartData = useMemo(
    () =>
      history.map((s) => ({
        date: s.date,
        label: format(parseISO(s.date), 'd MMM', { locale: fr }),
        load: s.max_load_kg,
      })),
    [history],
  )

  const yDomain = useMemo(() => {
    if (chartData.length === 0) return [0, 10] as const
    const loads = chartData.map((d) => d.load)
    const min = Math.floor(Math.min(...loads) - 5)
    const max = Math.ceil(Math.max(...loads) + 5)
    return [Math.max(0, min), max] as const
  }, [chartData])

  const stats = useMemo(() => {
    if (history.length === 0) return null
    const max = Math.max(...history.map((s) => s.max_load_kg))
    const latest = history[history.length - 1]
    const previous =
      history.length >= 2 ? history[history.length - 2] : undefined
    const delta = previous
      ? latest.max_load_kg - previous.max_load_kg
      : null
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

        {stats && (
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Dernier" value={`${stats.latest.max_load_kg} kg`} />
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

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          {chartData.length === 0 ? (
            <p className="py-12 text-center text-sm text-stone-400">
              Aucune performance enregistrée
            </p>
          ) : chartData.length === 1 ? (
            <p className="py-12 text-center text-sm text-stone-400">
              Une seule performance — ajoute-en une autre pour voir la courbe
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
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
                  domain={yDomain}
                  tick={{ fontSize: 12, fill: '#78716c' }}
                  tickLine={false}
                  axisLine={{ stroke: '#d6d3d1' }}
                  unit=" kg"
                />
                <Tooltip
                  formatter={(value) => [`${Number(value).toFixed(1)} kg`, 'Charge']}
                  labelFormatter={(label) => String(label)}
                  contentStyle={{
                    borderRadius: '0.5rem',
                    border: '1px solid #d6d3d1',
                    fontSize: '0.875rem',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="load"
                  stroke="#1c1917"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#1c1917' }}
                  activeDot={{ r: 5 }}
                />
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
                const delta = prev ? s.max_load_kg - prev.max_load_kg : null
                return (
                  <li
                    key={s.id}
                    className="flex items-center justify-between border-b border-stone-100 px-5 py-3 last:border-0"
                  >
                    <div>
                      <p className="text-sm text-stone-900">
                        {format(parseISO(s.date), 'd MMM yyyy', { locale: fr })}
                      </p>
                      {s.reps != null && (
                        <p className="text-xs text-stone-500">{s.reps} reps</p>
                      )}
                    </div>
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
                        {s.max_load_kg} kg
                      </span>
                    </div>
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
