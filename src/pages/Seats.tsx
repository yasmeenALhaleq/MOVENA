import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, DoorOpen, Footprints, Smartphone, X } from 'lucide-react'
import scene from '../assets/art/scene-desert.svg'
import { useI18n } from '../i18n/I18n'
import { showById } from '../data/schedule'
import { seatCode } from '../data/hallLayout'
import { tenant } from '../data/tenant'
import type { SectionId } from '../data/catalog'
import { showInfo } from '../lib/show'
import { go, href } from '../lib/router'
import { linesFor, useHold, useStore } from '../state/store'
import { FirstPersonHall, type SeatState, type Where } from '../hall/FirstPersonHall'
import { SeatMap2D } from '../hall/SeatMap2D'
import { Header } from '../components/Chrome'
import { Button, HoldTimer, OfferTag, Price, SeatCode, cx } from '../components/ui'

const SEC_COLOR: Record<SectionId, string> = { front: '#a34f62', standard: '#7a2a3f', premium: '#5a1c2b' }

export function SeatsPage({ showId }: { showId: string }) {
  const show = showById(showId)
  if (!show) return null
  return <Seats key={showId} showId={showId} />
}

function Seats({ showId }: { showId: string }) {
  const { t, L, dateLong, time } = useI18n()
  const { draft, startShow, toggleSeat, setSeats, showToast, bookings } = useStore()
  const show = showById(showId)!
  const own = useMemo(() => bookings.filter((b) => b.showId === showId && b.status === 'confirmed').flatMap((b) => b.seats), [bookings, showId])
  const info = showInfo(show, own)
  const { movie, hall, branch, layout } = info
  const mine = draft?.showId === showId ? draft.seats : []
  const hold = useHold()

  useEffect(() => startShow(showId), [showId, startShow])

  const [where, setWhere] = useState<Where>({ kind: 'walking' })
  const [view, setView] = useState<'3d' | '2d'>('3d')
  const [gyro, setGyro] = useState(false)
  const [webgl] = useState(() => {
    try {
      const c = document.createElement('canvas')
      return !!(c.getContext('webgl2') || c.getContext('webgl'))
    } catch {
      return false
    }
  })
  const touch = useMemo(() => matchMedia('(pointer: coarse)').matches, [])
  const canGyro = touch && 'DeviceOrientationEvent' in window
  const stageRef = useRef<HTMLDivElement>(null)
  const hallRef = useRef<FirstPersonHall | null>(null)

  const states = useMemo(() => {
    const m = new Map<string, SeatState>()
    info.booked.forEach((s) => m.set(s, 'booked'))
    info.held.forEach((s) => m.set(s, 'held'))
    mine.forEach((s) => m.set(s, 'mine'))
    return m
  }, [info, mine])
  const statesRef = useRef(states)
  statesRef.current = states

  // hold ran out → release seats
  useEffect(() => {
    if (hold === 0 && mine.length) {
      setSeats([])
      hallRef.current?.standUp()
      showToast(t('hold_expired'))
    }
  }, [hold, mine.length, setSeats, showToast, t])

  /** tap on a seat inside the hall — returns true to walk there and sit */
  const tapSeat = useCallback(
    (id: string) => {
      const st = statesRef.current.get(id) ?? 'avail'
      if (st === 'booked' || st === 'held') {
        showToast(t('seat_taken_toast', { c: seatCode(id) }))
        return false
      }
      if (st === 'mine') return true
      const r = toggleSeat(id)
      if (r === 'max') {
        showToast(t('max_reached', { n: tenant.maxSeats }))
        return false
      }
      return true
    },
    [toggleSeat, showToast, t],
  )
  const tapRef = useRef(tapSeat)
  tapRef.current = tapSeat

  /** 2D map / seat list: select or remove only */
  const toggleFromList = useCallback(
    (id: string) => {
      const st = statesRef.current.get(id) ?? 'avail'
      if (st === 'booked' || st === 'held') return showToast(t('seat_taken_toast', { c: seatCode(id) }))
      const r = toggleSeat(id)
      if (r === 'max') showToast(t('max_reached', { n: tenant.maxSeats }))
      if (r === 'removed' && where.kind === 'seated' && where.seat === id) hallRef.current?.standUp()
    },
    [toggleSeat, showToast, t, where],
  )

  useEffect(() => {
    if (!webgl || !stageRef.current) return
    const h = new FirstPersonHall(stageRef.current, {
      layout,
      states: statesRef.current,
      screenImage: movie.id === 'last-desert' ? scene : movie.poster,
      screenMode: movie.id === 'last-desert' ? 'wide' : 'poster',
      tint: movie.tint,
      onSeatTap: (id) => tapRef.current(id),
      onWhere: (w) => setWhere(w),
    })
    hallRef.current = h
    ;(window as unknown as { __hall?: FirstPersonHall }).__hall = h
    return () => {
      h.dispose()
      hallRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webgl, layout])

  useEffect(() => hallRef.current?.setStates(states), [states])
  useEffect(() => {
    if (!webgl) setView('2d')
  }, [webgl])

  const toggleGyro = async () => {
    const h = hallRef.current
    if (!h) return
    if (gyro) {
      h.disableGyro()
      setGyro(false)
      return
    }
    const ok = await h.enableGyro()
    setGyro(ok)
    if (!ok) showToast(t('gyro_denied'))
  }

  const lines = linesFor(showId, mine)
  const total = lines.reduce((a, l) => a + l.price, 0)
  const secName = (s: SectionId) => t(`sec_${s}` as 'sec_front')
  const seatSec = (id: string) => info.seats.find((s) => s.id === id)!
  const seated = where.kind === 'seated' ? where.seat : null
  const seatedMine = seated && mine.includes(seated) ? seated : null
  const seatedLine = seatedMine ? lines.find((l) => l.seat === seatedMine) : null
  const nextSeat = seated ? mine.find((s) => s !== seated) : undefined
  const curSection = where.kind === 'aisle' ? where.section : seated ? seatSec(seated).section : undefined
  const walking = where.kind === 'walking'
  const nbRight = seatedMine ? hallRef.current?.neighbour(seatedMine, 'right') ?? null : null
  const nbLeft = seatedMine ? hallRef.current?.neighbour(seatedMine, 'left') ?? null : null

  /** change place: swap the seat I'm sitting in for the next free one on that side */
  const moveSeat = (to: string | null) => {
    if (!to || !seatedMine) return
    const next = mine.includes(to) ? mine : mine.map((s) => (s === seatedMine ? to : s))
    setSeats(next)
    hallRef.current?.shiftSeat(to)
  }

  const about = (id: string) => {
    const s = seatSec(id)
    const rowIdx = layout.rows.findIndex((r) => r.letter === s.row) + 1
    const rowDef = layout.rows[rowIdx - 1]
    const off = Math.abs(s.n - (rowDef.seats + 1) / 2) / (rowDef.seats / 2)
    const toRight = s.n - 1
    const toLeft = rowDef.seats - s.n
    const near = Math.min(toRight, toLeft)
    const ratio = rowIdx / layout.rows.length
    return {
      row: t('row_of', { a: rowIdx, b: layout.rows.length }),
      angle: off < 0.3 ? t('angle_straight') : off < 0.7 ? t('angle_slight') : t('angle_side'),
      aisle: near === 0 ? t('aisle_next') : t('aisle_n', { n: near, side: toRight <= toLeft ? t('aisle_right') : t('aisle_left') }),
      sound: hall.type === 'dolby' && ratio > 0.35 && ratio < 0.8 && off < 0.5 ? t('sound_sweet') : ratio < 0.25 ? t('sound_front') : t('sound_good'),
      body: ratio < 0.3 ? t('view_body_front') : ratio > 0.8 ? t('view_body_back') : t('view_body_mid'),
      mid: off < 0.35,
    }
  }

  const whereLabel =
    where.kind === 'entrance'
      ? t('where_entrance')
      : where.kind === 'aisle'
        ? t('where_aisle', { s: secName(where.section) })
        : where.kind === 'row'
          ? t('where_row', { r: where.row })
          : where.kind === 'seated'
            ? t('where_seated', { c: seatCode(where.seat) })
            : t('walking')

  const review = () => go('/review')
  const ghost = 'border border-white/20 bg-midnight/70 !text-ivory hover:!bg-white/10'

  const panel = (
    <div className="flex flex-col gap-5">
      <section>
        <div className="flex items-baseline justify-between">
          <h2 className="text-[17px] font-medium">{t('your_seats')}</h2>
          <span className="num text-[12px] text-ink-3">{mine.length ? `${mine.length} / ${tenant.maxSeats}` : t('up_to_seats', { n: tenant.maxSeats })}</span>
        </div>
        {mine.length === 0 ? (
          <div className="mt-3 rounded-card border border-dashed border-strong p-4">
            <div className="text-[14px] font-medium">{t('no_seats_yet')}</div>
            <p className="mt-1 text-[13px] leading-[1.6] text-ink-3">{touch ? t('hint_fp_touch') : t('hint_fp')}</p>
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {lines.map((l) => (
              <li key={l.seat} className={cx('flex items-center gap-3 rounded-control border px-3 py-2', seated === l.seat ? 'border-champagne/50 bg-champagne/10' : 'border-hair bg-raised/60')}>
                <button
                  disabled={walking}
                  title={t('view_here')}
                  onClick={() => {
                    setView('3d')
                    hallRef.current?.goSeat(l.seat)
                  }}
                >
                  <SeatCode id={l.seat} tone="gold" />
                </button>
                <span className="flex-1 text-[13px] text-ink-2">{secName(l.section)}</span>
                <Price price={l.price} base={l.base > l.price ? l.base : undefined} size="sm" />
                <button onClick={() => toggleFromList(l.seat)} aria-label={`${t('remove')} ${seatCode(l.seat)}`} className="flex h-7 w-7 items-center justify-center rounded-tag text-ink-3 hover:bg-white/10 hover:text-ink">
                  <X size={14} strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {mine.length > 0 && (
          <div className="mt-3">
            <HoldTimer tone="dark" label />
          </div>
        )}
      </section>

      {seated && (
        <section className="fade">
          <h3 className="text-[14px] font-medium">{t('about_seat')}</h3>
          {(() => {
            const a = about(seated)
            return (
              <dl className="mt-2 space-y-2 text-[13px]">
                {[
                  [t('distance'), a.row],
                  [t('angle'), a.angle],
                  [t('nearest_aisle'), a.aisle],
                  [t('sound'), a.sound],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3">
                    <dt className="text-ink-3">{k}</dt>
                    <dd className="text-end">{v}</dd>
                  </div>
                ))}
              </dl>
            )
          })()}
        </section>
      )}

      <section>
        <h3 className="text-[14px] font-medium">{t('sections_prices')}</h3>
        <ul className="mt-2 space-y-1">
          {info.sections.map((s) => (
            <li key={s.id}>
              <button
                disabled={walking}
                title={t('walk_to', { s: secName(s.id) })}
                onClick={() => {
                  setView('3d')
                  hallRef.current?.goSection(s.id)
                }}
                className={cx('flex w-full items-center gap-3 rounded-control px-2 py-2 text-[14px] hover:bg-white/5 disabled:opacity-60', curSection === s.id && 'bg-white/5')}
              >
                <span className="h-3 w-3 rounded-[3px]" style={{ background: SEC_COLOR[s.id] }} />
                <span className="flex-1 text-start">{secName(s.id)}</span>
                <span className="num text-[12px] text-ink-3">
                  {s.left} {t('left')}
                </span>
                <Price price={s.price} base={s.offer ? s.base : undefined} size="sm" />
                <Footprints size={14} strokeWidth={1.75} className="text-ink-3" />
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[12px] text-ink-3">
          {(
            [
              ['#7a2a3f', t('st_available')],
              ['#e7c992', t('st_pick')],
              ['#3a3437', t('st_taken')],
              ['#8a6a3a', t('st_held')],
            ] as const
          ).map(([c, l]) => (
            <span key={l} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-3 rounded-[3px_3px_2px_2px]" style={{ background: c }} />
              {l}
            </span>
          ))}
        </div>
      </section>
    </div>
  )

  return (
    <div data-theme="dark" className="min-h-screen bg-page text-ink">
      <Header tone="dark" active="movies" />
      <div className="border-b border-hair">
        <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 md:px-16">
          <a href={href(`/movie/${movie.id}?branch=${branch.id}`)} aria-label={t('back')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-strong hover:bg-raised">
            <ArrowLeft size={18} strokeWidth={1.75} className="rtl:-scale-x-100" />
          </a>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-medium md:text-[17px]">{L(movie.title)}</div>
            <div className="truncate text-[12px] text-ink-3">
              {L(branch.name)} · {t('hall')} <span className="num">{hall.number}</span> · {dateLong(new Date(show.start))} · <span className="num">{time(new Date(show.start))}</span>
            </div>
          </div>
          <div className="hidden items-center gap-3 text-[12px] text-ink-3 md:flex">
            {t('choose_seats')} <span className="num">3 / 6</span>
            <span className="flex gap-1">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <span key={i} className={cx('h-1 w-5 rounded-full', i <= 3 ? 'bg-rose' : 'bg-strong')} />
              ))}
            </span>
          </div>
          <div className="md:hidden">
            <HoldTimer tone="dark" />
          </div>
        </div>
      </div>

      <main className="mx-auto grid max-w-[1440px] gap-0 md:grid-cols-[1fr_340px] md:gap-6 md:px-16 md:py-6">
        {/* The hall, seen through the customer's eyes */}
        <div className="relative h-[64vh] min-h-[420px] min-w-0 overflow-hidden bg-deep md:h-[688px] md:rounded-panel md:border md:border-hair">
          <div ref={stageRef} className={cx('absolute inset-0', view === '2d' && 'invisible')} />
          {view === '2d' && (
            <div className="absolute inset-0">
              <SeatMap2D layout={layout} states={states} onSeat={toggleFromList} />
            </div>
          )}

          {view === '3d' && (
            <>
              <div className="pointer-events-none absolute start-3 top-3 md:start-5 md:top-5">
                <span className="inline-flex h-9 items-center gap-2 rounded-control bg-midnight/75 px-3 text-[13px] text-ivory backdrop-blur">
                  {walking ? <Footprints size={15} strokeWidth={1.75} className="animate-pulse" /> : <span className="h-2 w-2 rounded-full bg-champagne" />}
                  {whereLabel}
                </span>
              </div>

              {!seated && !walking && <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ivory/50" />}

              {/* turn your head (physical left / right, not flipped in RTL) */}
              {!walking && (
                <>
                  <button
                    onClick={() => hallRef.current?.turn(0.5)}
                    aria-label={t('look_left')}
                    title={t('look_left')}
                    className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-midnight/60 text-ivory backdrop-blur transition-colors hover:bg-white/15 md:left-4"
                  >
                    <ChevronLeft size={20} strokeWidth={1.75} />
                  </button>
                  <button
                    onClick={() => hallRef.current?.turn(-0.5)}
                    aria-label={t('look_right')}
                    title={t('look_right')}
                    className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-midnight/60 text-ivory backdrop-blur transition-colors hover:bg-white/15 md:right-4"
                  >
                    <ChevronRight size={20} strokeWidth={1.75} />
                  </button>
                </>
              )}

              {seated && (
                <div className="fade pointer-events-none absolute end-3 top-14 max-w-[300px] rounded-card border border-white/10 bg-midnight/80 p-3 text-ivory backdrop-blur md:end-5 md:top-5">
                  <div className="flex items-center gap-2 text-[14px] font-medium">
                    {t('view_title')} <SeatCode id={seated} tone="gold" />
                  </div>
                  <p className="mt-1 text-[12px] leading-[1.6] text-ivory/70">{about(seated).body}</p>
                </div>
              )}

              {seatedMine && seatedLine && (
                <div className="fade absolute inset-x-3 bottom-[64px] mx-auto max-w-[360px] rounded-card border border-white/15 bg-midnight/90 p-3 text-ivory shadow-2xl backdrop-blur md:bottom-20">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[14px] font-medium">{t('row_seat', { r: seatSec(seatedMine).row, n: seatSec(seatedMine).n })}</div>
                      <div className="text-[12px] text-ivory/60">
                        {secName(seatedLine.section)} · {about(seatedMine).mid ? t('middle_row') : t('side_row')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Price price={seatedLine.price} base={seatedLine.base > seatedLine.price ? seatedLine.base : undefined} tone="light" />
                      {seatedLine.base > seatedLine.price && <OfferTag className="hidden !bg-champagne/15 !text-champagne sm:inline-flex" />}
                    </div>
                  </div>
                  {/* change place within the row — physical left on the left */}
                  <div dir="ltr" className="mt-3 flex items-center gap-2">
                    <button
                      disabled={!nbLeft || walking}
                      onClick={() => moveSeat(nbLeft)}
                      aria-label={nbLeft ? t('move_to', { c: seatCode(nbLeft) }) : t('look_left')}
                      className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-control border border-white/15 text-[12px] hover:bg-white/10 disabled:opacity-30"
                    >
                      <ChevronLeft size={16} strokeWidth={1.75} />
                      <span dir="auto">{nbLeft ? t('move_left', { c: seatCode(nbLeft) }) : '—'}</span>
                    </button>
                    <SeatCode id={seatedMine} tone="gold" />
                    <button
                      disabled={!nbRight || walking}
                      onClick={() => moveSeat(nbRight)}
                      aria-label={nbRight ? t('move_to', { c: seatCode(nbRight) }) : t('look_right')}
                      className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-control border border-white/15 text-[12px] hover:bg-white/10 disabled:opacity-30"
                    >
                      <span dir="auto">{nbRight ? t('move_right', { c: seatCode(nbRight) }) : '—'}</span>
                      <ChevronRight size={16} strokeWidth={1.75} />
                    </button>
                  </div>
                  <div className="mt-2 flex gap-2">
                    <Button variant="light" size="sm" className="flex-1" disabled={walking} onClick={() => hallRef.current?.standUp()}>
                      {t('stand_up')}
                    </Button>
                    {nextSeat && (
                      <Button variant="ghost" size="sm" className={ghost} onClick={() => hallRef.current?.goSeat(nextSeat)}>
                        {t('try_seat', { c: seatCode(nextSeat) })}
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" className={ghost} onClick={() => toggleFromList(seatedMine)}>
                      {t('remove')}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}

          <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 md:inset-x-5 md:bottom-5">
            <div className="flex flex-wrap items-center gap-2">
              {view === '3d' && !seatedMine && <div className="hidden max-w-[380px] rounded-control bg-midnight/70 px-3 py-2 text-[12px] text-ivory/75 backdrop-blur sm:block">{touch ? t('hint_fp_touch') : t('hint_fp')}</div>}
              {view === '3d' && canGyro && (
                <Button variant="ghost" size="sm" aria-pressed={gyro} className={cx(ghost, gyro && '!bg-champagne/20')} onClick={toggleGyro}>
                  <Smartphone size={14} strokeWidth={1.75} />
                  {gyro ? t('gyro_off') : t('gyro_on')}
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              {view === '3d' && where.kind !== 'entrance' && (
                <button
                  disabled={walking}
                  onClick={() => hallRef.current?.goEntrance()}
                  aria-label={t('back_entrance')}
                  title={t('back_entrance')}
                  className="flex h-10 w-10 items-center justify-center rounded-control border border-white/15 bg-midnight/80 text-ivory backdrop-blur hover:bg-white/10 disabled:opacity-50"
                >
                  <DoorOpen size={16} strokeWidth={1.75} />
                </button>
              )}
              {webgl && (
                <div className="flex rounded-control border border-white/15 bg-midnight/80 p-1 text-[12px] text-ivory backdrop-blur">
                  {(['3d', '2d'] as const).map((v) => (
                    <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className={cx('h-8 whitespace-nowrap rounded-[7px] px-3', view === v ? 'bg-white/15' : 'text-ivory/60')}>
                      {v === '3d' ? t('map_3d') : touch ? '2D' : t('map_2d')}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="flex flex-col px-4 pb-32 pt-5 md:rounded-panel md:border md:border-hair md:bg-card md:p-5 md:pb-5">
          {panel}
          <div className="mt-auto hidden border-t border-hair pt-4 md:block">
            <div className="flex items-baseline justify-between">
              <span className="text-[14px] text-ink-2">{t('total')}</span>
              <Price price={total} size="lg" />
            </div>
            <Button block size="lg" className="mt-3" arrow disabled={!mine.length} onClick={review}>
              {t('review_booking')}
            </Button>
          </div>
        </aside>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hair bg-card/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[12px] text-ink-3">{mine.length ? mine.map(seatCode).join(' · ') : t('no_seats_yet')}</div>
            <Price price={total} size="md" />
          </div>
          <Button arrow disabled={!mine.length} onClick={review}>
            {t('review_booking')}
          </Button>
        </div>
      </div>
    </div>
  )
}
