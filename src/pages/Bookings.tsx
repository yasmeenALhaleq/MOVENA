import { useState } from 'react'
import { Check, Clock } from 'lucide-react'
import { useI18n } from '../i18n/I18n'
import { showById, startOfToday } from '../data/schedule'
import { tenant } from '../data/tenant'
import { showInfo } from '../lib/show'
import { downloadIcs } from '../lib/ticket'
import { go, href } from '../lib/router'
import { useStore, type Booking } from '../state/store'
import { Header, Footer } from '../components/Chrome'
import { LoginSheet } from '../components/LoginSheet'
import { Button, Poster, SeatCode, Sheet, cx } from '../components/ui'

export function Bookings() {
  const { t, L, dateLong, time, money, lang } = useI18n()
  const { user, bookings, cancel } = useStore()
  const [tab, setTab] = useState<'up' | 'past'>('up')
  const [login, setLogin] = useState(false)
  const [confirm, setConfirm] = useState<Booking | null>(null)
  const now = Date.now()

  if (!user) {
    return (
      <>
        <Header active="bookings" />
        <main className="mx-auto max-w-md px-5 py-20 text-center">
          <h1 className="text-[24px] font-medium">{t('sign_in_bookings')}</h1>
          <p className="mt-2 text-[14px] text-ink-2">{t('sign_in_bookings_sub')}</p>
          <Button className="mt-6" onClick={() => setLogin(true)}>
            {t('sign_in')}
          </Button>
        </main>
        <LoginSheet open={login} onClose={() => setLogin(false)} onDone={() => setLogin(false)} />
        <Footer />
      </>
    )
  }

  const mine = bookings.filter((b) => b.phone === user.phone)
  const start = (b: Booking) => new Date(showById(b.showId)!.start).getTime()
  const upcoming = mine.filter((b) => start(b) > now && b.status === 'confirmed').sort((a, b) => start(a) - start(b))
  const past = mine.filter((b) => start(b) <= now || b.status === 'cancelled').sort((a, b) => start(b) - start(a))

  const when = (b: Booking) => {
    const d = new Date(start(b))
    d.setHours(0, 0, 0, 0)
    const days = Math.round((d.getTime() - startOfToday().getTime()) / 86400000)
    return days <= 0 ? t('today_at') : days === 1 ? t('in_day') : t('in_days', { n: days })
  }
  const cancelDeadline = (b: Booking) => new Date(start(b) - tenant.cancelHoursBefore * 3600000)

  return (
    <>
      <Header active="bookings" />
      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-6 md:px-16 md:pt-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <h1 className="text-[28px] font-medium md:text-[36px]">{t('my_bookings')}</h1>
          <div role="tablist" className="flex rounded-control border border-hair bg-card p-1 text-[14px]">
            {(
              [
                ['up', t('upcoming'), upcoming.length],
                ['past', t('past'), past.length],
              ] as const
            ).map(([k, l, n]) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={cx('flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[7px] px-4 md:flex-none', tab === k ? 'bg-burgundy text-white' : 'text-ink-2 hover:text-ink')}
              >
                {l} <span className={cx('num text-[12px]', tab === k ? 'text-white/70' : 'text-ink-3')}>{n}</span>
              </button>
            ))}
          </div>
        </div>

        {tab === 'up' && (
          <div className="mt-6 space-y-4">
            {upcoming.length === 0 && (
              <div className="rounded-panel border border-dashed border-strong p-8 text-center">
                <div className="text-[17px] font-medium">{t('no_upcoming')}</div>
                <p className="mt-1 text-[14px] text-ink-3">{t('no_upcoming_sub')}</p>
                <Button className="mt-5" onClick={() => go('/')}>
                  {t('browse_movies')}
                </Button>
              </div>
            )}
            {upcoming.map((b) => {
              const show = showById(b.showId)!
              const { movie, branch, hall } = showInfo(show)
              const dl = cancelDeadline(b)
              const canCancel = dl.getTime() > now
              return (
                <article key={b.code} className="rise flex flex-col gap-4 rounded-panel border border-hair bg-card p-4 md:flex-row md:items-center md:gap-6 md:p-6">
                  <div className="flex flex-1 gap-4">
                    <Poster movie={movie} plain className="w-[72px] shrink-0 !rounded-control md:w-[112px]" />
                    <div className="min-w-0 flex-1">
                      <span className="inline-flex h-6 items-center gap-1 rounded-tag bg-champagne/25 px-2 text-[12px] text-[#7a5718]">
                        <Clock size={12} strokeWidth={1.75} />
                        {when(b)}
                      </span>
                      <h2 className="mt-2 text-[20px] font-medium md:text-[24px]">{L(movie.title)}</h2>
                      <div className="mt-1 text-[14px] font-medium">
                        {dateLong(new Date(show.start))} · <span className="num">{time(new Date(show.start))}</span>
                      </div>
                      <div className="text-[13px] text-ink-3">
                        {L(branch.name)} · {t('hall')} <span className="num">{hall.number}</span> · {L(hall.label)}
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-hair pt-3">
                        <div>
                          <div className="text-[12px] text-ink-3">{t('booking_no')}</div>
                          <div className="num text-[14px] font-medium">{b.code}</div>
                        </div>
                        <div>
                          <div className="text-[12px] text-ink-3">{t('seats')}</div>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {b.seats.map((s) => (
                              <SeatCode key={s} id={s} />
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 md:w-[220px]">
                    <Button block onClick={() => go(`/ticket/${b.code}`)}>
                      {t('view_ticket')}
                    </Button>
                    <Button block variant="secondary" onClick={() => downloadIcs(b, lang)}>
                      {t('add_calendar')}
                    </Button>
                    <div className="flex items-center justify-between gap-2 pt-1 md:flex-col md:items-start">
                      <button disabled={!canCancel} onClick={() => setConfirm(b)} className="text-[14px] font-medium text-rose hover:underline disabled:text-ink-3 disabled:no-underline">
                        {t('cancel_booking')}
                      </button>
                      <span className="text-[12px] text-ink-3">{canCancel ? t('cancel_until', { d: `${dateLong(dl)} ${time(dl)}` }) : t('cancel_closed')}</span>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}

        {tab === 'past' && (
          <ul className="mt-6 divide-y divide-hair overflow-hidden rounded-panel border border-hair bg-card">
            {past.map((b) => {
              const show = showById(b.showId)!
              const { movie, branch, hall } = showInfo(show)
              return (
                <li key={b.code} className="flex items-start gap-4 p-4 md:items-center md:px-6">
                  <Poster movie={movie} plain className="w-[44px] shrink-0 !rounded-tag" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-medium">{L(movie.title)}</div>
                    <div className="text-[13px] text-ink-2">
                      {dateLong(new Date(show.start))} · <span className="num">{time(new Date(show.start))}</span>
                    </div>
                    <div className="text-[12px] text-ink-3">
                      {L(branch.name)} · {t('hall')} <span className="num">{hall.number}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 md:hidden">
                      {b.seats.map((s) => (
                        <SeatCode key={s} id={s} />
                      ))}
                    </div>
                  </div>
                  <div className="hidden items-center gap-2 md:flex">
                    {b.seats.map((s) => (
                      <SeatCode key={s} id={s} />
                    ))}
                  </div>
                  <div className="flex flex-col items-end gap-2 md:flex-row md:items-center md:gap-4">
                    {b.status === 'cancelled' ? (
                      <span className="rounded-tag bg-raised px-2 py-1 text-[12px] text-ink-3">{t('cancelled')}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-tag bg-positive/10 px-2 py-1 text-[12px] text-positive">
                        <Check size={12} strokeWidth={2} />
                        {t('attended')}
                      </span>
                    )}
                    <a href={href(`/movie/${movie.id}?branch=${branch.id}`)} className="text-[13px] font-medium text-burgundy hover:underline">
                      {t('book_again')}
                    </a>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </main>
      <Footer />

      <Sheet open={!!confirm} onClose={() => setConfirm(null)} label={t('cancel_booking')}>
        {confirm && (
          <>
            <h2 className="text-[20px] font-medium">{t('cancel_booking')}</h2>
            <p className="mt-3 text-[14px] leading-[1.7] text-ink-2">{t('cancel_confirm', { c: confirm.code, v: money(confirm.total) })}</p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
              <Button
                className="!bg-negative !text-white hover:opacity-90"
                onClick={() => {
                  cancel(confirm.code)
                  setConfirm(null)
                }}
              >
                {t('yes_cancel')}
              </Button>
              <Button variant="secondary" onClick={() => setConfirm(null)}>
                {t('keep')}
              </Button>
            </div>
          </>
        )}
      </Sheet>
    </>
  )
}
