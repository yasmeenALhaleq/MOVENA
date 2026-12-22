import type { Layout } from '../data/hallLayout'
import type { SeatState } from './FirstPersonHall'
import { useI18n } from '../i18n/I18n'

const FILL: Record<SeatState, string> = { avail: '#7a2a3f', booked: '#3a3437', held: '#8a6a3a', mine: '#e7c992' }

/** Flat seat map — same data as the 3D hall. Also the accessible fallback (keyboard + screen reader). */
export function SeatMap2D({ layout, states, onSeat }: { layout: Layout; states: Map<string, SeatState>; onSeat: (id: string) => void }) {
  const { t } = useI18n()
  const cell = 22,
    gap = 6,
    rowH = 30
  const maxSeats = Math.max(...layout.rows.map((r) => r.seats))
  const W = maxSeats * (cell + gap) + 80
  const H = layout.rows.length * rowH + 90
  return (
    <div className="flex h-full w-full items-center justify-center overflow-auto p-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-full max-h-full w-full max-w-[720px]" role="group" aria-label={t('map_2d')}>
        <path d={`M ${W * 0.15} 30 Q ${W / 2} 8 ${W * 0.85} 30`} stroke="#efe9de" strokeOpacity=".6" strokeWidth="3" fill="none" strokeLinecap="round" />
        <text x={W / 2} y={50} textAnchor="middle" fill="#8a8480" fontSize="11">
          {t('screen')}
        </text>
        {layout.rows.map((r, i) => {
          const y = 70 + i * rowH
          const rowW = r.seats * (cell + gap) - gap
          const w = r.recliner ? cell * 1.5 : cell
          const step = r.recliner ? (rowW - w) / Math.max(1, r.seats - 1) : cell + gap
          return (
            <g key={r.letter}>
              <text x={14} y={y + 15} fill="#8a8480" fontSize="11" fontFamily="Inter">
                {r.letter}
              </text>
              <text x={W - 14} y={y + 15} fill="#8a8480" fontSize="11" textAnchor="end" fontFamily="Inter">
                {r.letter}
              </text>
              {Array.from({ length: r.seats }, (_, k) => {
                const n = k + 1
                const id = r.letter + n
                const st = states.get(id) ?? 'avail'
                // seat 1 on the right, as in the hall
                const x = W / 2 + rowW / 2 - w - k * step
                const can = st === 'avail' || st === 'mine'
                return (
                  <rect
                    key={id}
                    x={x}
                    y={y}
                    width={w}
                    height={20}
                    rx={6}
                    fill={FILL[st]}
                    stroke={st === 'mine' ? '#fff' : 'none'}
                    strokeWidth={1.5}
                    className={can ? 'cursor-pointer outline-none hover:opacity-80 focus-visible:stroke-champagne' : ''}
                    tabIndex={can ? 0 : -1}
                    role="button"
                    aria-label={`${id}${st === 'mine' ? ' ✓' : st !== 'avail' ? ' ✕' : ''}`}
                    aria-pressed={st === 'mine'}
                    onClick={() => onSeat(id)}
                    onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSeat(id))}
                  />
                )
              })}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
