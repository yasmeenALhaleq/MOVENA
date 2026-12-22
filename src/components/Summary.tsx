import { Tag } from 'lucide-react'
import { useI18n } from '../i18n/I18n'
import { showById } from '../data/schedule'
import { showInfo } from '../lib/show'
import type { Line } from '../state/store'
import { tuesdayOffer } from '../data/catalog'
import { Divider, Kv, Poster, Price, SeatCode } from './ui'

/** Booking summary card used by Review, Payment and the login step */
export function Summary({ showId, lines, fee, compact }: { showId: string; lines: Line[]; fee: number; compact?: boolean }) {
  const { t, L, dateLong, time, money } = useI18n()
  const show = showById(showId)!
  const { movie, branch, hall } = showInfo(show)
  const sub = lines.reduce((a, l) => a + l.price, 0)
  const saved = lines.reduce((a, l) => a + (l.base - l.price), 0)
  const secName = (s: Line['section']) => t(`sec_${s}_s` as 'sec_front_s')
  return (
    <div className="rounded-panel border border-hair bg-card p-4 md:p-6">
      <div className="flex gap-4">
        <Poster movie={movie} plain className="w-[64px] shrink-0 !rounded-control md:w-[84px]" />
        <div className="min-w-0">
          <div className="text-[20px] font-medium leading-[1.4]">{L(movie.title)}</div>
          <div className="text-[13px] text-ink-3">
            {L(branch.name)} · {t('hall')} <span className="num">{hall.number}</span> · {L(hall.label)}
          </div>
          <div className="mt-1 text-[14px] font-medium">
            {dateLong(new Date(show.start))} · <span className="num">{time(new Date(show.start))}</span>
          </div>
        </div>
      </div>
      <Divider className="my-4" />
      <ul className="space-y-3">
        {lines.map((l) => (
          <li key={l.seat} className="flex items-center gap-3">
            <SeatCode id={l.seat} />
            <span className="flex-1 text-[13px] text-ink-2">
              {secName(l.section)}
              {l.base > l.price && ` · ${L(tuesdayOffer.name)}`}
            </span>
            <Price price={l.price} base={l.base > l.price ? l.base : undefined} size="sm" />
          </li>
        ))}
      </ul>
      <Kv className="mt-4" k={t('service_fee')} v={<Price price={fee} size="sm" />} />
      {!compact && (
        <>
          <Divider className="my-4" />
          <div className="flex items-baseline justify-between">
            <span className="text-[15px] font-medium">{t('total')}</span>
            <Price price={sub + fee} size="lg" />
          </div>
        </>
      )}
      {saved > 0 && (
        <div className="mt-3 flex items-center gap-1.5 text-[13px] text-positive">
          <Tag size={14} strokeWidth={1.75} />
          {t('you_saved', { v: money(saved), o: L(tuesdayOffer.name) })}
        </div>
      )}
    </div>
  )
}

/** Step header used by review / payment */
export function FlowBar({ title, sub, step, back }: { title: string; sub?: string; step: number; back: string }) {
  const { t } = useI18n()
  return (
    <div className="border-b border-hair">
      <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-3 md:px-16 md:py-4">
        <a href={back} aria-label={t('back')} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-strong hover:bg-raised">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="rtl:-scale-x-100">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </a>
        <div className="min-w-0 flex-1">
          <div className="text-[16px] font-medium md:text-[20px]">{title}</div>
          {sub && <div className="text-[12px] text-ink-3 md:text-[13px]">{sub}</div>}
        </div>
        <div className="hidden items-center gap-3 text-[12px] text-ink-3 sm:flex">
          {title} <span className="num">{step} / 6</span>
          <span className="flex gap-1">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <span key={i} className={i <= step ? 'h-1 w-5 rounded-full bg-rose' : 'h-1 w-5 rounded-full bg-strong'} />
            ))}
          </span>
        </div>
      </div>
    </div>
  )
}
