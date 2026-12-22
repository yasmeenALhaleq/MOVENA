import { useMemo, useState } from 'react'
import { ChevronLeft, Play } from 'lucide-react'
import { useI18n } from '../i18n/I18n'
import { branches, movieById } from '../data/catalog'
import { hallOf, isOfferDay, minPrice, nextDays, showtimesFor, type Showtime } from '../data/schedule'
import { showInfo } from '../lib/show'
import { go, href, type Route } from '../lib/router'
import { useStore } from '../state/store'
import { Header, Footer } from '../components/Chrome'
import { Button, OfferTag, Poster, Price, cx } from '../components/ui'

export function MoviePage({ id, route }: { id: string; route: Route }) {
  const { t, L, lang, dayName, dateLong, time } = useI18n()
  const { startShow } = useStore()
  const movie = movieById(id)
  const days = useMemo(() => nextDays(7), [])
  const [branchId, setBranch] = useState(route.query.get('branch') ?? 'abdoun')
  const [dayIdx, setDay] = useState(Number(route.query.get('day') ?? 0) || 0)
  const day = days[dayIdx]
  const shows = showtimesFor(movie.id, branchId, day)
  const now = Date.now()
  const firstOpen = shows.find((s) => new Date(s.start).getTime() > now + 10 * 60000)
  const [picked, setPicked] = useState<string | null>(null)
  const sel = shows.find((s) => s.id === picked) ?? firstOpen ?? null

  // group by hall type
  const groups = useMemo(() => {
    const g = new Map<string, Showtime[]>()
    for (const s of shows) {
      const h = hallOf(s)
      const k = h.type
      g.set(k, [...(g.get(k) ?? []), s])
    }
    const order = ['dolby', 'vip', 'standard']
    return [...g.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
  }, [shows])

  const branch = branches.find((b) => b.id === branchId)!
  const pick = (s: Showtime) => setPicked(s.id)
  const proceed = () => {
    if (!sel) return
    startShow(sel.id)
    go(`/seats/${encodeURIComponent(sel.id)}`)
  }

  const selInfo = sel ? showInfo(sel) : null

  return (
    <>
      <Header active="movies" />
      <main className="mx-auto max-w-[1440px] px-5 pb-28 pt-6 md:px-16 md:pb-20 md:pt-10">
        <nav className="mb-6 hidden items-center gap-2 text-[13px] text-ink-3 md:flex">
          <a href={href('/')} className="hover:text-ink">
            {t('nav_movies')}
          </a>
          <ChevronLeft size={14} className="ltr:rotate-180" />
          <span className="text-ink-2">{L(movie.title)}</span>
        </nav>
        <div className="grid gap-8 md:grid-cols-[300px_1fr] md:gap-12 lg:grid-cols-[340px_1fr]">
          {/* poster column */}
          <aside className="flex gap-4 md:block">
            <Poster movie={movie} className="w-[120px] shrink-0 md:w-full" />
            <div className="md:hidden">
              <h1 className="text-[24px] font-medium leading-[1.3]">{L(movie.title)}</h1>
              <div className="mt-1 text-[13px] text-ink-3">
                {L(movie.genre)} · <span className="num">{movie.minutes}</span> {t('min')} · <span className="num">{movie.rating}</span>
              </div>
              <div className="mt-1 text-[13px] text-ink-3">{L(movie.language)}</div>
            </div>
            <div className="mt-4 hidden md:block">
              <Button variant="secondary" block>
                <Play size={15} strokeWidth={1.75} className="rtl:-scale-x-100" />
                {t('watch_trailer')}
                <span className="num text-ink-3">2:14</span>
              </Button>
            </div>
          </aside>

          <div className="min-w-0">
            <div className="hidden md:block">
              <h1 className="text-[36px] font-medium leading-[1.4]">{L(movie.title)}</h1>
              <div className="mt-3 flex flex-wrap gap-2 text-[12px]">
                {[L(movie.genre), `${movie.minutes} ${t('min')}`, movie.rating === 'G' ? t('all_ages') : movie.rating, L(movie.language)].map((x) => (
                  <span key={x} className="rounded-tag bg-raised px-2 py-1 text-ink-2">
                    {x}
                  </span>
                ))}
                {movie.id === 'last-desert' && <span className="rounded-tag bg-midnight px-2 py-1 text-champagne">Dolby Atmos</span>}
              </div>
            </div>
            <p className="mt-4 max-w-[720px] text-[15px] leading-[1.8] text-ink-2 md:text-[17px]">{L(movie.synopsis)}</p>
            <dl className="mt-5 grid max-w-[600px] grid-cols-3 gap-4 text-[13px]">
              <div>
                <dt className="text-ink-3">{t('director')}</dt>
                <dd className="mt-1 font-medium">{L(movie.director)}</dd>
              </div>
              <div>
                <dt className="text-ink-3">{t('starring')}</dt>
                <dd className="mt-1 font-medium">{L(movie.cast)}</dd>
              </div>
              <div>
                <dt className="text-ink-3">{t('production')}</dt>
                <dd className="mt-1 font-medium">
                  {t('jordan')} <span className="num">{movie.year}</span>
                </dd>
              </div>
            </dl>

            {/* Booking card */}
            <section className="mt-8 rounded-panel border border-hair bg-card p-4 md:p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[20px] font-medium">{t('book_ticket')}</h2>
                {selInfo && (
                  <div className="flex items-center gap-2">
                    {(() => {
                      const p = minPrice(selInfo.hall.type, selInfo.show.start)
                      return (
                        <>
                          <Price price={p.price} base={p.offer ? p.base : undefined} size="lg" />
                          {p.offer && <OfferTag className="hidden sm:inline-flex" />}
                        </>
                      )
                    })()}
                  </div>
                )}
              </div>

              <div className="mt-5 text-[13px] text-ink-3">{t('branch')}</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {branches.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => {
                      setBranch(b.id)
                      setPicked(null)
                    }}
                    aria-pressed={b.id === branchId}
                    className={cx('h-10 rounded-control border px-4 text-[14px]', b.id === branchId ? 'border-burgundy bg-burgundy text-white' : 'border-strong bg-card hover:bg-raised')}
                  >
                    {L(b.name)}
                  </button>
                ))}
              </div>

              <div className="mt-5 text-[13px] text-ink-3">{dayIdx === 0 ? t('today') : dateLong(day)}</div>
              <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
                {days.map((d, i) => {
                  const on = i === dayIdx
                  const off = isOfferDay(d.toISOString())
                  return (
                    <button
                      key={i}
                      onClick={() => {
                        setDay(i)
                        setPicked(null)
                      }}
                      aria-pressed={on}
                      className={cx('flex h-[64px] w-[56px] shrink-0 flex-col items-center justify-center rounded-control border', on ? 'border-burgundy bg-burgundy text-white' : 'border-strong bg-card hover:bg-raised')}
                    >
                      <span className="text-[12px]">{lang === 'ar' ? dayName(d) : dayName(d, true)}</span>
                      <span className="num text-[15px] font-medium">{d.getDate()}</span>
                      {off && <span className={cx('text-[10px]', on ? 'text-champagne' : 'text-rose')}>{t('offer')}</span>}
                    </button>
                  )
                })}
              </div>

              {shows.length === 0 && <p className="mt-6 text-[14px] text-ink-3">{t('no_shows')}</p>}
              {groups.map(([type, list]) => {
                const h0 = hallOf(list[0])
                const p = minPrice(h0.type, list[0].start)
                return (
                  <div key={type} className="mt-6">
                    <div className="flex flex-wrap items-baseline gap-x-2 text-[14px]">
                      <span className="font-medium">{L(h0.label)}</span>
                      <span className="text-[13px] text-ink-3">
                        · {t('hall')} <span className="num">{[...new Set(list.map((s) => hallOf(s).number))].join('، ')}</span> · {t('from')}{' '}
                        <span className="num">{p.price.toFixed(2)}</span>
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      {list.map((s) => {
                        const info = showInfo(s)
                        const past = new Date(s.start).getTime() < now + 10 * 60000
                        const on = sel?.id === s.id
                        const full = 1 - info.left / info.total
                        const few = info.left <= 8
                        return (
                          <button
                            key={s.id}
                            disabled={past || info.left === 0}
                            onClick={() => pick(s)}
                            aria-pressed={on}
                            className={cx(
                              'rounded-card border p-3 text-start transition-colors',
                              on ? 'border-burgundy bg-burgundy/[0.04] ring-1 ring-burgundy' : 'border-strong bg-card hover:border-ink-3',
                              (past || info.left === 0) && 'opacity-40',
                            )}
                          >
                            <div className="num text-[20px] font-medium" dir="ltr">
                              {time(new Date(s.start))}
                            </div>
                            <div className="mt-0.5 text-[12px] text-ink-2">
                              {t('hall')} <span className="num">{hallOf(s).number}</span> · {L(hallOf(s).label)}
                            </div>
                            <div className={cx('mt-1 text-[12px]', few ? 'text-rose' : 'text-ink-3')}>
                              {few ? t('last_n_seats', { n: info.left }) : `${info.left} ${t('seats_left')}`}
                            </div>
                            <div className="mt-2 h-1 overflow-hidden rounded-full bg-raised">
                              <div className={cx('h-full rounded-full', few ? 'bg-rose' : 'bg-burgundy/70')} style={{ width: `${Math.round(full * 100)}%` }} />
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })}

              {sel && selInfo && (
                <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-hair bg-card/95 px-5 py-3 backdrop-blur md:static md:mt-8 md:border-0 md:bg-transparent md:p-0 md:pt-6 md:[border-top:1px_solid_var(--hair)]">
                  <div className="min-w-0">
                    <div className="text-[14px] font-medium">
                      {dateLong(new Date(sel.start))} · <span className="num">{time(new Date(sel.start))}</span>
                    </div>
                    <div className="truncate text-[12px] text-ink-3">
                      {L(branch.name)} · {t('hall')} <span className="num">{selInfo.hall.number}</span> · {L(selInfo.hall.label)}
                    </div>
                  </div>
                  <Button arrow onClick={proceed}>
                    {t('choose_seats')}
                  </Button>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
      <Footer />
    </>
  )
}
