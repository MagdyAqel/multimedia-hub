import { useState } from 'react'
import { useI18n } from '../lib/i18n'

interface Point {
  id: string
  percent: number
  date: string
}

/**
 * Single-series score trend: thin bars on a 0–100 scale, one hue, recessive grid,
 * per-bar hover/focus tooltip and an accessible table alternative.
 */
export function ScoreTrend({ points, title }: { points: Point[]; title: string }) {
  const { formatDate } = useI18n()
  const [active, setActive] = useState<string | null>(null)
  return (
    <figure>
      <figcaption className="mb-3 font-semibold">{title}</figcaption>
      <div className="relative h-44 ps-8" aria-hidden="true">
        {[0, 50, 100].map((g) => (
          <div key={g} className="absolute inset-x-0 ps-8" style={{ bottom: `${g}%` }}>
            <span className="absolute start-0 -translate-y-1/2 text-[10px] text-slate-600 dark:text-slate-400" dir="ltr">
              {g}%
            </span>
            <div className="border-t border-slate-200 dark:border-slate-800" />
          </div>
        ))}
        <div className="absolute inset-y-0 end-0 start-8 flex items-end gap-1.5 px-1">
          {points.map((p) => (
            <div
              key={p.id}
              className="group relative flex h-full flex-1 items-end justify-center"
              onMouseEnter={() => setActive(p.id)}
              onMouseLeave={() => setActive(null)}
            >
              <div
                className="w-full max-w-6 rounded-t bg-indigo-500 transition-opacity group-hover:opacity-80 dark:bg-indigo-400"
                style={{ height: `${Math.max(p.percent, 1)}%` }}
              />
              {active === p.id && (
                <div className="absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-lg bg-slate-900 px-2 py-1 text-xs text-white shadow dark:bg-white dark:text-slate-900">
                  <span dir="ltr">{p.percent}%</span> · {formatDate(p.date)}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.id}>
              <td>{formatDate(p.date)}</td>
              <td>{p.percent}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
