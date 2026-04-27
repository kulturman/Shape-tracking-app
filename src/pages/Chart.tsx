import { useEffect, useMemo, useState } from 'react'
import { subDays, format, parseISO } from 'date-fns'
import { fr } from 'date-fns/locale'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts'
import { useAuth } from '../store/auth'
import { useEntries } from '../store/entries'
import { Link } from 'react-router-dom'

const FILTERS = [
  { label: '7j', days: 7 },
  { label: '30j', days: 30 },
  { label: '90j', days: 90 },
  { label: 'Tout', days: 0 },
] as const

type Filter = (typeof FILTERS)[number]

export function ChartPage() {
  const { session, profile } = useAuth()
  const { entries, loaded, load } = useEntries()
  const [filter, setFilter] = useState<Filter>(FILTERS[1])

  const userId = session?.user.id

  useEffect(() => {
    if (userId && !loaded) void load(userId)
  }, [userId, loaded, load])

  const weightEntries = useMemo(() => {
    const withWeight = entries.filter((e) => e.weight_kg !== null)
    if (filter.days === 0) return withWeight

    const cutoff = format(subDays(new Date(), filter.days), 'yyyy-MM-dd')
    return withWeight.filter((e) => e.date >= cutoff)
  }, [entries, filter])

  const allWeightsSorted = useMemo(
    () =>
      [...entries]
        .filter((e) => e.weight_kg !== null)
        .sort((a, b) => (a.date < b.date ? -1 : 1)),
    [entries],
  )

  const chartData = useMemo(() => {
    const sorted = [...weightEntries].sort((a, b) =>
      a.date < b.date ? -1 : 1,
    )
    return sorted.map((e) => {
      const idx = allWeightsSorted.findIndex((w) => w.date === e.date)
      const window = allWeightsSorted
        .slice(Math.max(0, idx - 6), idx + 1)
        .map((w) => w.weight_kg!)
      const avg7 =
        window.length >= 2
          ? window.reduce((s, v) => s + v, 0) / window.length
          : undefined
      return {
        date: e.date,
        label: format(parseISO(e.date), 'd MMM', { locale: fr }),
        weight: e.weight_kg,
        avg7,
      }
    })
  }, [weightEntries, allWeightsSorted])

  const yDomain = useMemo(() => {
    if (chartData.length === 0) return [0, 100] as const
    const weights = chartData.map((d) => d.weight!)
    const target = profile?.target_weight_kg ?? 0
    const allValues = [...weights, target].filter(Boolean)
    const min = Math.floor(Math.min(...allValues) - 1)
    const max = Math.ceil(Math.max(...allValues) + 1)
    return [min, max] as const
  }, [chartData, profile])

  if (!profile) return null

  return (
    <main className="min-h-screen bg-stone-50">
      <div className="mx-auto w-full max-w-lg px-5 py-8 space-y-6">
        <header className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-stone-900">
            Courbe de poids
          </h1>
          <Link
            to="/"
            className="text-sm text-stone-500 hover:text-stone-700"
          >
            Retour
          </Link>
        </header>

        <div className="flex gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              onClick={() => setFilter(f)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                filter.label === f.label
                  ? 'bg-stone-900 text-white'
                  : 'bg-white border border-stone-300 text-stone-600 hover:bg-stone-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
          {chartData.length === 0 ? (
            <p className="py-12 text-center text-sm text-stone-400">
              Pas encore de données de poids
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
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
                  formatter={(value, name) => [
                    `${Number(value).toFixed(1)} kg`,
                    name === 'avg7' ? 'Moy. 7j' : 'Poids',
                  ]}
                  labelFormatter={(label) => String(label)}
                  contentStyle={{
                    borderRadius: '0.5rem',
                    border: '1px solid #d6d3d1',
                    fontSize: '0.875rem',
                  }}
                />
                <ReferenceLine
                  y={profile.target_weight_kg}
                  stroke="#059669"
                  strokeDasharray="6 4"
                  strokeWidth={1.5}
                  label={{
                    value: `Objectif ${profile.target_weight_kg} kg`,
                    position: 'insideTopRight',
                    fontSize: 11,
                    fill: '#059669',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="weight"
                  stroke="#1c1917"
                  strokeWidth={2}
                  dot={{ r: 3, fill: '#1c1917' }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="avg7"
                  stroke="#2563eb"
                  strokeWidth={3}
                  strokeOpacity={0.6}
                  dot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>

        {chartData.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-5 text-xs text-stone-500">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 bg-stone-900" /> Poids
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-1 w-4 rounded bg-blue-600 opacity-60" /> Moy. 7j
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-emerald-600" /> Objectif
              </span>
            </div>
            <div className="flex justify-between text-sm text-stone-500">
              <span>{chartData.length} pesées</span>
              <span>
                {chartData[0].label} → {chartData[chartData.length - 1].label}
              </span>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
