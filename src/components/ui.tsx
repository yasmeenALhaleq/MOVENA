import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { ArrowRight, Clock, X } from 'lucide-react'
import { useI18n } from '../i18n/I18n'
import { tenant } from '../data/tenant'
import { seatCode } from '../data/hallLayout'
import type { Movie } from '../data/catalog'
import { useHold, useStore } from '../state/store'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/* ---------------- Button ---------------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'light'
  size?: 'md' | 'lg' | 'sm'
  arrow?: boolean
  block?: boolean
}
export function Button({ variant = 'primary', size = 'md', arrow, block, className, children, ...p }: BtnProps) {
  const v = {
    primary: 'bg-action text-on-action hover:bg-action-hover',
    secondary: 'bg-card text-ink border border-strong hover:bg-raised',
    ghost: 'text-ink hover:bg-raised',
    light: 'bg-ivory text-midnight hover:bg-white',
  }[variant]
  const s = { sm: 'h-9 px-3 text-[13px]', md: 'h-11 px-5 text-[14px]', lg: 'h-12 px-6 text-[15px]' }[size]
  return (
    <button
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-control font-medium transition-[background-color,transform,opacity] duration-150 active:scale-[0.98] disabled:opacity-40 disabled:active:scale-100',
        v,
        s,
        block && 'w-full',
        className,
      )}
    >
      {children}
      {arrow && <ArrowRight size={16} strokeWidth={1.75} className="rtl:-scale-x-100" />}
    </button>
  )
}

/* ---------------- Seat code chip — the product's signature detail ---------------- */
export function SeatCode({ id, tone = 'light', className }: { id: string; tone?: 'light' | 'dark' | 'gold'; className?: string }) {
  const t = {
    light: 'bg-card border-strong text-ink',
    dark: 'bg-white/5 border-white/15 text-ivory',
    gold: 'bg-champagne border-champagne text-midnight',
  }[tone]
  return (
    <span dir="ltr" className={cx('num inline-flex h-7 items-center gap-1.5 rounded-tag border px-2 text-[12px] font-medium', t, className)}>
      <span aria-hidden className={cx('h-2 w-2 rounded-[2px_2px_1px_1px]', tone === 'gold' ? 'bg-midnight/70' : 'bg-burgundy')} />
      {seatCode(id)}
    </span>
  )
}

/* ---------------- Price with offer ---------------- */
export function Price({ price, base, size = 'md', tone = 'ink' }: { price: number; base?: number; size?: 'sm' | 'md' | 'lg'; tone?: 'ink' | 'light' }) {
  const { cur } = useI18n()
  const big = { sm: 'text-[14px]', md: 'text-[16px]', lg: 'text-[22px]' }[size]
  const offer = base !== undefined && base > price
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      {offer && <span className={cx('num text-[12px] line-through', tone === 'light' ? 'text-ivory/50' : 'text-ink-3')}>{base!.toFixed(2)}</span>}
      <span className={cx('num font-medium', big, offer ? (tone === 'light' ? 'text-champagne' : 'text-rose') : '')}>{price.toFixed(2)}</span>
      <span className={cx('text-[12px]', tone === 'light' ? 'text-ivory/60' : 'text-ink-3')}>{cur}</span>
    </span>
  )
}

export function OfferTag({ className }: { className?: string }) {
  const { lang } = useI18n()
  return (
    <span className={cx('inline-flex h-6 items-center rounded-tag bg-rose/10 px-2 text-[12px] text-rose', className)}>
      {lang === 'ar' ? 'عرض الثلاثاء' : 'Tuesday offer'}
    </span>
  )
}

/* ---------------- Poster: artwork + localized title ---------------- */
export function Poster({ movie, className, plain }: { movie: Movie; className?: string; plain?: boolean }) {
  const { lang, t, L } = useI18n()
  const en = movie.title.en.toUpperCase()
  return (
    <div className={cx('relative overflow-hidden rounded-card bg-midnight [container-type:inline-size]', className)} style={{ aspectRatio: '2 / 3' }}>
      <img src={movie.poster} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      {!plain && (
        <>
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/55 to-transparent" />
          <span dir="ltr" className="brand absolute start-[6.6cqw] top-[5cqw] text-[3.4cqw] tracking-[0.24em] text-white/80">
            {en}
          </span>
          <div className="absolute inset-x-[6.6cqw] bottom-[6cqw] text-start text-white">
            <div className="text-[10.8cqw] font-medium leading-[1.12] tracking-[-0.01em]">{L(movie.title)}</div>
            <div className="mt-[2cqw] text-[4.6cqw] text-white/75">
              {t('director')} {L(movie.director)}
            </div>
            <div className="num mt-[1.5cqw] text-[3.8cqw] text-white/60">{movie.year}</div>
          </div>
        </>
      )}
      <span className="sr-only">{lang === 'ar' ? 'ملصق' : 'Poster'}</span>
    </div>
  )
}

/* ---------------- Tenant logo ---------------- */
export function Logo({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const { L } = useI18n()
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width="32" height="22" viewBox="0 0 32 22" aria-hidden>
        <rect width="32" height="22" rx="7" fill="#542638" />
        <path d="M8 15.5c0-4.4 3.6-8 8-8s8 3.6 8 8" fill="none" stroke="#D6B987" strokeWidth="2" strokeLinecap="round" />
        <circle cx="16" cy="15.5" r="1.8" fill="#D6B987" />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={cx('text-[15px] font-semibold', tone === 'light' ? 'text-ivory' : 'text-ink')}>{L(tenant.name)}</span>
        <span className={cx('brand mt-1 text-[8px] tracking-[0.22em]', tone === 'light' ? 'text-ivory/60' : 'text-ink-3')}>{tenant.wordmark}</span>
      </span>
    </span>
  )
}

/* ---------------- Hold timer ---------------- */
export function HoldTimer({ tone = 'light', label }: { tone?: 'light' | 'dark'; label?: boolean }) {
  const left = useHold()
  const { t } = useI18n()
  if (left === null) return null
  const mm = Math.floor(left / 60)
  const ss = String(left % 60).padStart(2, '0')
  const low = left < 60
  return (
    <span
      role="timer"
      aria-live="off"
      className={cx(
        'inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-[12px]',
        tone === 'dark' ? 'bg-champagne/15 text-champagne' : 'bg-champagne/25 text-[#7a5718]',
        low && 'bg-rose/15 text-rose',
      )}
    >
      <Clock size={14} strokeWidth={1.75} />
      {label && <span>{t('seats_held')}</span>}
      <span className="num font-medium" dir="ltr">
        {mm}:{ss}
      </span>
    </span>
  )
}

/* ---------------- Dialog: centered on desktop, bottom sheet on mobile ---------------- */
export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const { t } = useI18n()
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', k)
      document.body.style.overflow = prev
    }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={label}>
      <button aria-label={t('close')} className="absolute inset-0 bg-midnight/55 animate-[rise_.2s_ease-out]" onClick={onClose} />
      <div className="rise relative w-full max-w-[440px] rounded-t-[20px] bg-card p-5 pb-8 shadow-[0_24px_60px_rgba(0,0,0,.25)] md:rounded-panel md:p-6">
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-strong md:hidden" />
        <button onClick={onClose} aria-label={t('close')} className="absolute end-4 top-4 hidden h-8 w-8 items-center justify-center rounded-control text-ink-3 hover:bg-raised md:flex">
          <X size={18} strokeWidth={1.75} />
        </button>
        {children}
      </div>
    </div>
  )
}

/* ---------------- Toast ---------------- */
export function Toast() {
  const { toast } = useStore()
  if (!toast) return null
  return (
    <div role="status" className="rise fixed inset-x-4 bottom-6 z-[60] mx-auto max-w-md rounded-control bg-midnight px-4 py-3 text-center text-[14px] text-ivory shadow-lg md:bottom-8">
      {toast}
    </div>
  )
}

export function Divider({ className }: { className?: string }) {
  return <div className={cx('h-px w-full bg-hair', className)} />
}

export function Kv({ k, v, className }: { k: ReactNode; v: ReactNode; className?: string }) {
  return (
    <div className={cx('flex items-center justify-between gap-4 text-[15px]', className)}>
      <span className="text-ink-2">{k}</span>
      <span>{v}</span>
    </div>
  )
}
