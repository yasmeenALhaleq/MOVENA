import { Check } from 'lucide-react'
import { useI18n } from '../i18n/I18n'
import { showById } from '../data/schedule'
import { showInfo } from '../lib/show'
import { qrPath, qrPayload, downloadIcs } from '../lib/ticket'
import { go } from '../lib/router'
import { useStore, type Booking } from '../state/store'
import { Header, Footer } from '../components/Chrome'
import { Button, Logo, SeatCode, cx } from '../components/ui'

export function TicketCard({ b }: { b: Booking }) {
  const { t, L, dateLong, time } = useI18n()
  const show = showById(b.showId)!
  const { movie, branch, hall } = showInfo(show)
  const q = qrPath(qrPayload(b))
  const cancelled = b.status === 'cancelled'
  return (
    <div className={cx('mx-auto flex w-full max-w-[680px] flex-col overflow-hidden rounded-panel shadow-[0_24px_60px_rgba(23,21,26,.18)] md:flex-row', cancelled && 'opacity-60 grayscale')}>
      <div className="relative flex-1 bg-midnight p-5 text-ivory md:p-7">
        <Logo tone="light" />
        <div className="mt-6 text-[26px] font-medium leading-[1.3]">{L(movie.title)}</div>
        <div className="mt-1 text-[13px] text-champagne">{L(hall.label)}</div>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px] sm:grid-cols-4">
          {[
            [t('date'), dateLong(new Date(show.start))],
            [t('time'), time(new Date(show.start))],
            [t('hall'), `${hall.number}`],
            [t('branch'), L(branch.name)],
          ].map(([k, v]) => (
            <div key={k}>
              <dt className="text-ivory/50">{k}</dt>
              <dd className="mt-0.5 font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-5 flex flex-wrap items-center gap-2 text-[13px] text-ivory/50">
          {t('seats')}
          {b.seats.map((s) => (
            <SeatCode key={s} id={s} tone="gold" />
          ))}
        </div>
        {/* perforation */}
        <span className="absolute -bottom-3 start-[-12px] h-6 w-6 rounded-full bg-page md:bottom-auto md:start-auto md:-end-3 md:-top-3" />
        <span className="absolute -bottom-3 end-[-12px] h-6 w-6 rounded-full bg-page md:-bottom-3 md:-end-3 md:top-auto" />
      </div>
      <div className="flex flex-col items-center justify-center gap-3 border-t-2 border-dashed border-midnight/10 bg-card p-6 md:w-[230px] md:border-s-2 md:border-t-0">
        <svg viewBox={`-2 -2 ${q.n + 4} ${q.n + 4}`} className="h-40 w-40 rounded-control bg-white" shapeRendering="crispEdges" role="img" aria-label={b.code}>
          <path d={q.d} fill="#17151a" />
        </svg>
        <div className="num text-[16px] font-semibold tracking-[0.08em]">{b.code}</div>
        <div className="text-center text-[12px] text-ink-3">{cancelled ? t('cancelled') : t('show_code')}</div>
      </div>
    </div>
  )
}

export function TicketPage({ code }: { code: string }) {
  const { t, lang } = useI18n()
  const { bookings } = useStore()
  const b = bookings.find((x) => x.code === code)
  if (!b) {
    return (
      <>
        <Header />
        <main className="mx-auto max-w-xl px-5 py-24 text-center">
          <p className="text-ink-2">{t('not_found')}</p>
          <Button className="mt-6" onClick={() => go('/bookings')}>
            {t('my_bookings')}
          </Button>
        </main>
      </>
    )
  }
  const pretty = b.phone.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3')
  return (
    <>
      <Header />
      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 md:px-16 md:pt-14">
        <div className="rise text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-positive/10 text-positive">
            <Check size={22} strokeWidth={2} />
          </div>
          <h1 className="mt-4 text-[26px] font-medium md:text-[36px]">{t('confirmed')}</h1>
          <p className="mt-2 text-[14px] text-ink-2">
            {t('sms_sent')}{' '}
            <span dir="ltr" className="num">
              {pretty}
            </span>
          </p>
        </div>
        <div className="rise mt-8 md:mt-10" style={{ animationDelay: '80ms' }}>
          <TicketCard b={b} />
        </div>
        <p className="mt-4 text-center text-[12px] text-ink-3 md:hidden">{t('brightness')}</p>
        <div className="mx-auto mt-8 flex max-w-[680px] flex-col gap-3 sm:flex-row sm:justify-center">
          <Button onClick={() => go('/bookings')}>{t('my_bookings')}</Button>
          <Button variant="secondary" onClick={() => downloadIcs(b, lang)}>
            {t('add_calendar')}
          </Button>
        </div>
      </main>
      <Footer />
    </>
  )
}
