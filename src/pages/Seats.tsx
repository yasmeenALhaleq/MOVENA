import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, Eye, Maximize2, Minus, Plus, RotateCcw, RotateCw, X } from 'lucide-react'
import scene from '../assets/art/scene-desert.svg'
import { useI18n } from '../i18n/I18n'
import { showById } from '../data/schedule'
import { seatCode } from '../data/hallLayout'
import { tenant } from '../data/tenant'
import type { SectionId } from '../data/catalog'
import { showInfo } from '../lib/show'
import { go, href } from '../lib/router'
import { linesFor, useHold, useStore } from '../state/store'
import { HallScene, type Mode, type SeatState } from '../hall/HallScene'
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
  const { t, L, dateLong, time, lang } = useI18n()
  const { draft, startShow, toggleSeat, setSeats, showToast, bookings } = useStore()
  const show = showById(showId)!
  const own = useMemo(() => bookings.filter((b) => b.showId === showId && b.status === 'confirmed').flatMap((b) => b.seats), [bookings, showId])
  const info = showInfo(show, own)
  const { movie, hall, branch, layout } = info
  const mine = draft?.showId === showId ? draft.seats : []
  const hold = useHold()

  useEffect(() => startShow(showId), [showId, startShow])

  const [mode, setMode] = useState<Mode>({ kind: 'overview' })
  const [view, setView] = useState<'3d' | '2d'>('3d')
  const [focus, setFocus] = useState<string | null>(null)
  const [webgl] = useState(() => {
    try {
      const c = document.createElement('canvas')
      return !!(c.getContext('webgl2') || c.getContext('webgl'))
    } catch {
      return false
    }
  })
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<HallScene | null>(null)
  const tagRefs = useRef(new Map<SectionId, HTMLElement>())
  const popRef = useRef<HTMLDivElement>(null)
  const focusRef = useRef<string | null>(null)
  focusRef.current = focus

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
      setFocus(null)
      setMode((m) => (m.kind === 'seat' ? { kind: 'overview' } : m))
      showToast(t('hold_expired'))
    }
  }, [hold, mine.length, setSeats, showToast, t])

  const clickSeat = useCallback(
    (id: string) => {
      const st = statesRef.current.get(id) ?? 'avail'
      if (st === 'booked' || st === 'held') {
        showToast(t('seat_taken_toast', { c: seatCode(id) }))
        return
      }
      const r = toggleSeat(id)
      if (r === 'max') showToast(t('max_reached', { n: tenant.maxSeats }))
      else if (r === 'added') setFocus(id)
      else if (focusRef.current === id) setFocus(null)
    },
    [toggleSeat, showToast, t],
  )
  const clickRef = useRef(clickSeat)
  clickRef.current = clickSeat

  // overlay positions follow the camera every rendered frame
  const placeOverlays = useCallback(() => {
    const sc = sceneRef.current
    if (!sc) return
    tagRefs.current.forEach((el, sec) => {
      const c = sc.sectionCenters.get(sec)
      const p = c && sc.project(c.clone().setY(c.y + 0.6))
      if (p) el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`
    })
    const f = focusRef.current
    if (popRef.current && f) {
      const v = sc.seatPos(f)
      const p = v && sc.project(v)
      if (p) {
        const el = popRef.current
        const W = el.parentElement!.clientWidth
        const H = el.parentElement!.clientHeight
        const w = el.offsetWidth,
          h = el.offsetHeight
        if (W < 640) {
          // phones: dock the seat card above the bottom controls instead of floating it
          el.style.transform = `translate(${(W - w) / 2}px, ${H - h - 64}px)`
          return
        }
        const x = Math.min(Math.max(p.x - w / 2, 8), W - w - 8)
        const above = p.y - h - 14
        const y = above < 56 ? p.y + 18 : above
        el.style.transform = `translate(${x}px, ${y}px)`
      }
    }
  }, [])

  useEffect(() => {
    if (!webgl || !stageRef.current) return
    const sc = new HallScene(stageRef.current, {
      layout,
      states: statesRef.current,
      screenImage: movie.id === 'last-desert' ? scene : movie.poster,
      screenMode: movie.id === 'last-desert' ? 'wide' : 'poster',
      tint: movie.tint,
      onSeatClick: (id) => clickRef.current(id),
      onSectionClick: (s) => setMode({ kind: 'section', section: s }),
      onHover: () => {},
      onFrame: () => placeOverlays(),
    })
    sceneRef.current = sc
    return () => {
      sc.dispose()
      sceneRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webgl, layout])

  useEffect(() => sceneRef.current?.setStates(states), [states])
  useEffect(() => sceneRef.current?.setMode(mode), [mode])
  useEffect(() => placeOverlays(), [focus, mode, placeOverlays])
  useEffect(() => {
    if (!webgl) setView('2d')
  }, [webgl])

  const lines = linesFor(showId, mine)
  const total = lines.reduce((a, l) => a + l.price, 0)
  const curSection = mode.kind === 'section' ? mode.section : mode.kind === 'seat' ? info.seats.find((s) => s.id === mode.seat)?.section : undefined
  const secName = (s: SectionId) => t(`sec_${s}` as 'sec_front')
  const seatSec = (id: string) => info.seats.find((s) => s.id === id)!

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

  const seatMode = mode.kind === 'seat' ? mode.seat : null
  const nextSeat = seatMode ? mine.find((s) => s !== seatMode) : undefined
  const review = () => go('/review')

  /* ------------ panel content (desktop side panel / mobile below the stage) ------------ */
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
            <p className="mt-1 text-[13px] leading-[1.6] text-ink-3">{t('no_seats_hint')}</p>
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {lines.map((l) => (
              <li key={l.seat} className="flex items-center gap-3 rounded-control border border-hair bg-raised/60 px-3 py-2">
                <button onClick={() => setMode({ kind: 'seat', seat: l.seat })} title={t('view_here')}>
                  <SeatCode id={l.seat} tone="gold" />
                </button>
                <span className="flex-1 text-[13px] text-ink-2">{secName(l.section)}</span>
                <Price price={l.price} base={l.base > l.price ? l.base : undefined} size="sm" />
                <button onClick={() => clickSeat(l.seat)} aria-label={`${t('remove')} ${seatCode(l.seat)}`} className="flex h-7 w-7 items-center justify-center rounded-tag text-ink-3 hover:bg-white/10 hover:text-ink">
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

      {seatMode && (
        <section className="rise">
          <h3 className="text-[14px] font-medium">{t('about_seat')}</h3>
          {(() => {
            const a = about(seatMode)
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
                onClick={() => {
                  setView('3d')
                  setMode({ kind: 'section', section: s.id })
                }}
                className={cx('flex w-full items-center gap-3 rounded-control px-2 py-2 text-[14px] hover:bg-white/5', curSection === s.id && 'bg-white/5')}
              >
                <span className="h-3 w-3 rounded-[3px]" style={{ background: SEC_COLOR[s.id] }} />
                <span className="flex-1 text-start">{secName(s.id)}</span>
                <span className="num text-[12px] text-ink-3">
                  {s.left} {t('left')}
                </span>
                <Price price={s.price} base={s.offer ? s.base : undefined} size="sm" />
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

  const crumbs = (
    <nav className="flex max-w-full items-center gap-1 overflow-x-auto rounded-control bg-midnight/70 p-1 text-[12px] backdrop-blur" aria-label="breadcrumb">
      <button onClick={() => setMode({ kind: 'overview' })} className={cx('whitespace-nowrap rounded-tag px-2.5 py-1.5', mode.kind === 'overview' ? 'bg-white/10 text-ivory' : 'text-ivory/60 hover:text-ivory')}>
        {t('whole_hall')}
      </button>
      {curSection && (
        <>
          <ChevronLeft size={12} className="shrink-0 text-ivory/40 ltr:rotate-180" />
          <button onClick={() => setMode({ kind: 'section', section: curSection })} className={cx('whitespace-nowrap rounded-tag px-2.5 py-1.5', mode.kind === 'section' ? 'bg-white/10 text-ivory' : 'text-ivory/60 hover:text-ivory')}>
            {t('section_label', { s: secName(curSection) })}
          </button>
        </>
      )}
      {seatMode && (
        <>
          <ChevronLeft size={12} className="shrink-0 text-ivory/40 ltr:rotate-180" />
          <span className="whitespace-nowrap rounded-tag bg-white/10 px-2.5 py-1.5 text-ivory">{t('view_from', { c: seatCode(seatMode) })}</span>
        </>
      )}
    </nav>
  )

  const focusSeat = focus && mine.includes(focus) && mode.kind === 'section' && view === '3d' ? focus : null
  const focusLine = focusSeat ? lines.find((l) => l.seat === focusSeat) : null

  return (
    <div data-theme="dark" className="min-h-screen bg-page text-ink">
      <Header tone="dark" active="movies" />
      {/* flow bar */}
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
        {/* Stage */}
        <div className="relative h-[58vh] min-h-[380px] min-w-0 overflow-hidden bg-deep md:h-[688px] md:rounded-panel md:border md:border-hair">
          <div ref={stageRef} className={cx('absolute inset-0', view === '2d' && 'invisible')} />
          {view === '2d' && (
            <div className="absolute inset-0">
              <SeatMap2D layout={layout} states={states} onSeat={clickSeat} />
            </div>
          )}

          {/* section tags (overview) */}
          {view === '3d' &&
            mode.kind === 'overview' &&
            info.sections.map((s) => (
              <button
                key={s.id}
                ref={(el) => {
                  if (el) tagRefs.current.set(s.id, el)
                  else tagRefs.current.delete(s.id)
                }}
                onClick={() => setMode({ kind: 'section', section: s.id })}
                className="absolute left-0 top-0 rounded-control border border-white/15 bg-midnight/85 px-2 py-1 text-start md:px-3 md:py-2 text-ivory shadow-lg backdrop-blur transition-colors hover:border-champagne/60"
                style={{ transform: 'translate(-9999px,0)' }}
              >
                <span className="flex items-center gap-2 text-[12px] font-medium md:text-[13px]">
                  <span className="h-2 w-2 rounded-full" style={{ background: SEC_COLOR[s.id] }} />
                  {secName(s.id)}
                  <span className="num font-normal text-ivory/70 md:hidden">{s.price.toFixed(2)}</span>
                </span>
                <span className="mt-0.5 hidden text-[11px] text-ivory/60 md:block">
                  {t('from')} <span className="num text-ivory">{s.price.toFixed(2)}</span> {lang === 'ar' ? 'د.أ' : 'JOD'} · <span className="num">{s.left}</span> {t('left')}
                </span>
              </button>
            ))}

          {/* seat popover (section) */}
          {focusSeat && focusLine && (
            <div ref={popRef} className="fade absolute left-0 top-0 z-10 w-[min(300px,calc(100%-16px))] sm:w-[260px] rounded-card border border-white/15 bg-midnight/95 p-3 text-ivory shadow-2xl backdrop-blur" style={{ transform: 'translate(-9999px,0)' }}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[14px] font-medium">{t('row_seat', { r: seatSec(focusSeat).row, n: seatSec(focusSeat).n })}</div>
                  <div className="text-[12px] text-ivory/60">
                    {secName(focusLine.section)} · {about(focusSeat).mid ? t('middle_row') : t('side_row')}
                  </div>
                </div>
                <SeatCode id={focusSeat} tone="gold" />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <Price price={focusLine.price} base={focusLine.base > focusLine.price ? focusLine.base : undefined} size="md" tone="light" />
                {focusLine.base > focusLine.price && <OfferTag className="!bg-champagne/15 !text-champagne" />}
              </div>
              <div className="mt-3 flex gap-2">
                <Button variant="light" size="sm" className="flex-1" onClick={() => setMode({ kind: 'seat', seat: focusSeat })}>
                  <Eye size={14} strokeWidth={1.75} />
                  {t('view_here')}
                </Button>
                <Button variant="ghost" size="sm" className="border border-white/15 !text-ivory hover:!bg-white/10" onClick={() => clickSeat(focusSeat)}>
                  {t('remove')}
                </Button>
              </div>
            </div>
          )}

          {/* breadcrumb */}
          <div className="absolute start-3 top-3 max-w-[calc(100%-24px)] md:start-5 md:top-5">{crumbs}</div>

          {/* seat view caption */}
          {seatMode && view === '3d' && (
            <div className="rise absolute end-3 top-16 max-w-[320px] rounded-card border border-white/10 bg-midnight/80 p-3 text-ivory backdrop-blur md:end-5 md:top-5">
              <div className="flex items-center gap-2 text-[14px] font-medium">
                {t('view_title')} <SeatCode id={seatMode} tone="gold" />
              </div>
              <p className="mt-1 text-[12px] leading-[1.6] text-ivory/70">{about(seatMode).body}</p>
            </div>
          )}

          {/* controls */}
          <div className="absolute bottom-3 end-3 flex items-end gap-2 md:bottom-5 md:end-5">
            {view === '3d' && mode.kind !== 'seat' && (
              <div className="hidden flex-col overflow-hidden rounded-control border border-white/15 bg-midnight/80 text-ivory backdrop-blur sm:flex">
                {[
                  [Plus, () => sceneRef.current?.zoom(0.8), 'zoom in'],
                  [Minus, () => sceneRef.current?.zoom(1.25), 'zoom out'],
                  [RotateCcw, () => sceneRef.current?.rotate(0.25), 'rotate'],
                  [RotateCw, () => sceneRef.current?.rotate(-0.25), 'rotate'],
                  [Maximize2, () => sceneRef.current?.reset(), 'reset'],
                ].map(([I, fn, l], i) => {
                  const Icon = I as typeof Plus
                  return (
                    <button key={i} onClick={fn as () => void} aria-label={l as string} className="flex h-10 w-10 items-center justify-center hover:bg-white/10">
                      <Icon size={16} strokeWidth={1.75} />
                    </button>
                  )
                })}
              </div>
            )}
            {webgl && (
              <div className="flex rounded-control border border-white/15 bg-midnight/80 p-1 text-[12px] text-ivory backdrop-blur">
                {(['3d', '2d'] as const).map((v) => (
                  <button key={v} onClick={() => setView(v)} aria-pressed={view === v} className={cx('h-8 rounded-[7px] px-3', view === v ? 'bg-white/15' : 'text-ivory/60')}>
                    {v === '3d' ? t('map_3d') : t('map_2d')}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* hint / seat actions */}
          <div className="absolute bottom-3 start-3 md:bottom-5 md:start-5">
            {seatMode ? (
              <div className="flex flex-wrap gap-2">
                <Button variant="light" size="sm" onClick={() => setMode({ kind: 'section', section: seatSec(seatMode).section })}>
                  {t('back_to_section')}
                </Button>
                {nextSeat && (
                  <Button variant="ghost" size="sm" className="border border-white/20 bg-midnight/70 !text-ivory hover:!bg-white/10" onClick={() => setMode({ kind: 'seat', seat: nextSeat })}>
                    {t('try_seat', { c: seatCode(nextSeat) })}
                  </Button>
                )}
              </div>
            ) : (
              view === '3d' && <div className="hidden max-w-[360px] rounded-control bg-midnight/70 px-3 py-2 text-[12px] text-ivory/70 backdrop-blur sm:block">{mode.kind === 'overview' ? t('hint_overview') : t('hint_section')}</div>
            )}
          </div>
        </div>

        {/* Panel */}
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

      {/* mobile bottom bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-hair bg-card/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[12px] text-ink-3">{mine.length ? mine.map(seatCode).join(' · ') : t('no_seats_yet')}</div>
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
