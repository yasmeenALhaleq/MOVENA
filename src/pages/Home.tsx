import { useEffect, useMemo, useState } from 'react'
import { Calendar, ChevronDown, Clock, Film, MapPin, Play } from 'lucide-react'
import scene from '../assets/art/scene-desert.svg'
import { useI18n } from '../i18n/I18n'
import { branches, movies } from '../data/catalog'
import { hallOf, minPrice, nextDays, nextShowToday, showtimesFor } from '../data/schedule'
import { go, href, type Route } from '../lib/router'
import { Header, Footer } from '../components/Chrome'
import { Button, OfferTag, Poster, Price, cx } from '../components/ui'

function Select({ icon, label, value, onChange, options }: { icon: React.ReactNode; label: string; value: string; onChange: (v: string) => void; options: { v: string; l: string }[] }) {
  return (
    <label className="block min-w-0 flex-1">
      <span className="mb-1.5 block text-[13px] text-ink-3">{label}</span>
      <span className="relative flex h-11 items-center gap-2 rounded-control border border-strong bg-card px-3 focus-within:border-burgundy">
        <span className="text-ink-3">{icon}</span>
        <select value={value} onChange={(e) => onChange(e.target.value)} className="h-full w-full min-w-0 appearance-none bg-transparent pe-6 text-[14px] outline-none">
          {options.map((o) => (
            <option key={o.v} value={o.v}>
              {o.l}
            </option>
          ))}
        </select>
        <ChevronDown size={16} strokeWidth={1.75} className="pointer-events-none absolute end-3 text-ink-3" />
      </span>
    </label>
  )
}

export function Home({ route }: { route: Route }) {
  const { t, L, lang, dateLong, time, dayName } = useI18n()
  const hero = movies[0]
  const next = nextShowToday(hero.id, 'abdoun')
  const days = useMemo(() => nextDays(7), [])
  const [qMovie, setQMovie] = useState(hero.id)
  const [qBranch, setQBranch] = useState('abdoun')
  const [qDay, setQDay] = useState('0')
  const [tab, setTab] = useState<'today' | 'tomorrow' | 'week'>('today')

  useEffect(() => {
    if (route.query.get('s') === 'branches') document.getElementById('branches')?.scrollIntoView({ behavior: 'smooth' })
  }, [route])

  const dayFor = tab === 'today' ? days[0] : tab === 'tomorrow' ? days[1] : days[0]
  const meta = (m: (typeof movies)[number]) => `${L(m.genre)} · ${m.minutes} ${t('min')} · ${m.rating === 'G' ? t('all_ages') : m.rating}`

  return (
    <>
      <Header active="movies" />
      <main>
        {/* Hero — the one rich moment on this screen */}
        <section className="relative overflow-hidden bg-midnight text-ivory">
          <img src={scene} alt="" className={cx('absolute inset-0 h-full w-full object-cover', lang === 'en' && '-scale-x-100')} />
          <div className="absolute inset-0 bg-gradient-to-l from-black/70 via-black/30 to-transparent ltr:bg-gradient-to-r" />
          <div className="relative mx-auto flex min-h-[540px] max-w-[1440px] flex-col justify-end px-5 pb-12 pt-24 md:min-h-[620px] md:justify-center md:px-16 md:pb-16">
            <div className="max-w-[560px]">
              <div className="flex items-center gap-2 text-[13px] text-ivory/70">
                {t('now_showing_in')} <span className="text-champagne">Dolby Atmos</span>
              </div>
              <h1 className="mt-3 text-[40px] font-medium leading-[1.25] md:text-[56px]">{L(hero.title)}</h1>
              <p className="mt-4 text-[16px] leading-[1.7] text-ivory/80 md:text-[17px]">{L(hero.tagline)}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ivory/60">
                <span>{L(hero.genre)}</span>
                <span className="num">
                  {hero.minutes} {t('min')}
                </span>
                <span className="num">{hero.rating}</span>
                <span>{L(hero.language)}</span>
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button variant="light" size="lg" arrow onClick={() => go(`/movie/${hero.id}`)}>
                  {t('book_seat')}
                </Button>
                <Button variant="ghost" size="lg" className="border border-white/25 !text-ivory hover:!bg-white/10">
                  <Play size={15} strokeWidth={1.75} className="rtl:-scale-x-100" />
                  {t('watch_trailer')}
                </Button>
              </div>
              {next && (
                <div className="mt-6 flex items-center gap-2 text-[13px] text-ivory/60">
                  <Clock size={14} strokeWidth={1.75} />
                  {t('next_show_today')}
                  <span className="num text-ivory">{time(new Date(next.start))}</span>
                  <span>· {L(branches[0].name)}</span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Quick booking */}
        <section className="mx-auto -mt-8 max-w-[1440px] px-5 md:px-16">
          <form
            className="relative flex flex-col gap-3 rounded-panel border border-hair bg-card p-4 shadow-[0_12px_40px_rgba(23,21,26,.08)] md:flex-row md:items-end md:p-5"
            onSubmit={(e) => {
              e.preventDefault()
              go(`/movie/${qMovie}?branch=${qBranch}&day=${qDay}`)
            }}
          >
            <Select icon={<Film size={16} strokeWidth={1.75} />} label={t('movie')} value={qMovie} onChange={setQMovie} options={movies.map((m) => ({ v: m.id, l: L(m.title) }))} />
            <Select icon={<MapPin size={16} strokeWidth={1.75} />} label={t('branch')} value={qBranch} onChange={setQBranch} options={branches.map((b) => ({ v: b.id, l: L(b.name) }))} />
            <Select
              icon={<Calendar size={16} strokeWidth={1.75} />}
              label={t('day')}
              value={qDay}
              onChange={setQDay}
              options={days.map((d, i) => ({ v: String(i), l: i === 0 ? `${t('today')}${lang === 'ar' ? '،' : ','} ${dateLong(d)}` : i === 1 ? `${t('tomorrow')}${lang === 'ar' ? '،' : ','} ${dateLong(d)}` : dateLong(d) }))}
            />
            <Button type="submit" className="md:w-auto" size="md">
              {t('see_showtimes')}
            </Button>
          </form>
        </section>

        {/* Now showing */}
        <section className="mx-auto max-w-[1440px] px-5 pt-14 md:px-16 md:pt-20">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-[24px] font-medium md:text-[28px]">{t('now_showing')}</h2>
            <div role="tablist" className="flex rounded-control border border-hair bg-card p-1 text-[13px]">
              {(['today', 'tomorrow', 'week'] as const).map((k) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={cx('h-8 rounded-[7px] px-3', tab === k ? 'bg-raised font-medium text-ink' : 'text-ink-3 hover:text-ink')}
                >
                  {k === 'today' ? t('today') : k === 'tomorrow' ? t('tomorrow') : t('this_week')}
                </button>
              ))}
            </div>
          </div>
          <div className="-mx-5 mt-6 flex snap-x gap-4 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 lg:grid-cols-6">
            {movies.map((m) => {
              const st = showtimesFor(m.id, 'abdoun', dayFor)[0] ?? showtimesFor(m.id, 'sweifieh', dayFor)[0]
              const p = st ? minPrice(hallOf(st).type, st.start) : null
              return (
                <a key={m.id} href={href(`/movie/${m.id}`)} className="group block w-[150px] shrink-0 snap-start md:w-auto">
                  <Poster movie={m} className="transition-transform duration-300 group-hover:-translate-y-1" />
                  <div className="mt-3 text-[15px] font-medium">{L(m.title)}</div>
                  <div className="mt-0.5 text-[12px] text-ink-3">{meta(m)}</div>
                  {p && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Price price={p.price} base={p.offer ? p.base : undefined} size="sm" />
                      {p.offer && <OfferTag />}
                    </div>
                  )}
                </a>
              )
            })}
          </div>
          {tab === 'week' && <p className="mt-4 text-[13px] text-ink-3">{days.slice(0, 7).map((d) => dayName(d, true)).join(' · ')}</p>}
        </section>

        {/* Branches */}
        <section id="branches" className="mx-auto max-w-[1440px] scroll-mt-20 px-5 py-14 md:px-16 md:py-20">
          <h2 className="text-[24px] font-medium md:text-[28px]">{t('branches')}</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3 md:gap-6">
            {branches.map((b) => (
              <div key={b.id} className="rounded-card border border-hair bg-card p-5">
                <div className="flex items-center gap-2 text-[16px] font-medium">
                  <MapPin size={16} strokeWidth={1.75} className="text-rose" />
                  {L(b.name)}
                </div>
                <div className="mt-2 text-[14px] text-ink-2">{L(b.address)}</div>
                <div className="mt-1 text-[13px] text-ink-3">
                  <span className="num">{b.halls.length}</span> {t('halls')}
                  {b.halls.some((h) => h.type === 'dolby') && ` · ${t('incl_dolby')}`}
                </div>
                <a href={href(`/movie/${hero.id}?branch=${b.id}`)} className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-burgundy hover:underline">
                  {t('branch_showtimes')}
                  <span aria-hidden className="rtl:-scale-x-100">→</span>
                </a>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
