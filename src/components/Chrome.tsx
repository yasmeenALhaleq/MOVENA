import { useState } from 'react'
import { Globe, Menu, Ticket, User, X } from 'lucide-react'
import { useI18n } from '../i18n/I18n'
import { useStore } from '../state/store'
import { tenant } from '../data/tenant'
import { branches } from '../data/catalog'
import { href } from '../lib/router'
import { LoginSheet } from './LoginSheet'
import { Logo, cx } from './ui'

export function Header({ tone = 'light', active }: { tone?: 'light' | 'dark'; active?: 'movies' | 'branches' | 'bookings' }) {
  const { t, lang, setLang } = useI18n()
  const { user, logout } = useStore()
  const [menu, setMenu] = useState(false)
  const [login, setLogin] = useState(false)
  const dark = tone === 'dark'
  const link = (k: typeof active, to: string, label: string) => (
    <a
      href={href(to)}
      className={cx(
        'text-[14px] transition-colors',
        active === k ? (dark ? 'text-ivory font-medium' : 'text-ink font-medium') : dark ? 'text-ivory/60 hover:text-ivory' : 'text-ink-2 hover:text-ink',
      )}
    >
      {label}
    </a>
  )
  const phoneLabel = user ? user.phone.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3') : ''
  return (
    <header className={cx('sticky top-0 z-40 border-b backdrop-blur', dark ? 'border-white/10 bg-midnight/90' : 'border-hair bg-page/90')}>
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-8 px-5 md:px-16">
        <a href={href('/')} aria-label={tenant.name[lang]}>
          <Logo tone={dark ? 'light' : 'dark'} />
        </a>
        <nav className="hidden items-center gap-7 md:flex">
          {link('movies', '/', t('nav_movies'))}
          {link('branches', '/?s=branches', t('nav_branches'))}
          {link('bookings', '/bookings', t('nav_bookings'))}
        </nav>
        <div className="ms-auto hidden items-center gap-2 md:flex">
          <button
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            aria-label={t('lang_switch_label')}
            className={cx('inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-[13px]', dark ? 'text-ivory/80 hover:bg-white/10' : 'text-ink-2 hover:bg-raised')}
          >
            <Globe size={16} strokeWidth={1.75} />
            <span lang={lang === 'ar' ? 'en' : 'ar'}>{t('lang_switch')}</span>
          </button>
          {user ? (
            <button
              onClick={logout}
              title={t('sign_out')}
              className={cx('inline-flex h-9 items-center gap-2 rounded-control border px-3 text-[13px]', dark ? 'border-white/15 text-ivory' : 'border-strong text-ink')}
            >
              <User size={16} strokeWidth={1.75} />
              <span dir="ltr" className="num">
                {phoneLabel}
              </span>
            </button>
          ) : (
            <button
              onClick={() => setLogin(true)}
              className={cx('inline-flex h-9 items-center gap-2 rounded-control border px-3 text-[13px]', dark ? 'border-white/15 text-ivory' : 'border-strong text-ink')}
            >
              <User size={16} strokeWidth={1.75} />
              {t('sign_in')}
            </button>
          )}
        </div>
        <div className="ms-auto flex items-center gap-1 md:hidden">
          <a href={href('/bookings')} aria-label={t('nav_bookings')} className={cx('flex h-10 w-10 items-center justify-center rounded-control', dark ? 'text-ivory' : 'text-ink')}>
            <Ticket size={20} strokeWidth={1.75} />
          </a>
          <button onClick={() => setMenu(true)} aria-label="Menu" className={cx('flex h-10 w-10 items-center justify-center rounded-control', dark ? 'text-ivory' : 'text-ink')}>
            <Menu size={20} strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {menu && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
          <button className="absolute inset-0 bg-midnight/50" aria-label={t('close')} onClick={() => setMenu(false)} />
          <div className="rise absolute inset-y-0 end-0 flex w-[82%] max-w-[320px] flex-col bg-page p-5 text-ink">
            <div className="flex items-center justify-between">
              <Logo />
              <button onClick={() => setMenu(false)} aria-label={t('close')} className="flex h-10 w-10 items-center justify-center rounded-control hover:bg-raised">
                <X size={20} strokeWidth={1.75} />
              </button>
            </div>
            <nav className="mt-8 flex flex-col gap-1 text-[16px]" onClick={() => setMenu(false)}>
              <a className="rounded-control px-3 py-3 hover:bg-raised" href={href('/')}>
                {t('nav_movies')}
              </a>
              <a className="rounded-control px-3 py-3 hover:bg-raised" href={href('/?s=branches')}>
                {t('nav_branches')}
              </a>
              <a className="rounded-control px-3 py-3 hover:bg-raised" href={href('/bookings')}>
                {t('nav_bookings')}
              </a>
            </nav>
            <div className="mt-auto space-y-2">
              <button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="flex h-11 w-full items-center gap-2 rounded-control border border-strong px-3 text-[14px]">
                <Globe size={16} strokeWidth={1.75} />
                <span lang={lang === 'ar' ? 'en' : 'ar'}>{t('lang_switch_label')}</span>
              </button>
              <button
                onClick={() => {
                  setMenu(false)
                  user ? logout() : setLogin(true)
                }}
                className="flex h-11 w-full items-center gap-2 rounded-control border border-strong px-3 text-[14px]"
              >
                <User size={16} strokeWidth={1.75} />
                {user ? `${t('sign_out')} · ` : t('sign_in')}
                {user && (
                  <span dir="ltr" className="num">
                    {phoneLabel}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      <LoginSheet open={login} onClose={() => setLogin(false)} onDone={() => setLogin(false)} />
    </header>
  )
}

export function Footer() {
  const { t, L } = useI18n()
  return (
    <footer className="bg-midnight text-ivory">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-8 px-5 py-10 md:flex-row md:items-end md:justify-between md:px-16">
        <div>
          <div className="text-[15px] font-semibold">{L(tenant.name)}</div>
          <div className="mt-1 text-[13px] text-ivory/60">{branches.map((b) => `${L(b.name)}`).join(' · ')}</div>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-[13px] text-ivory/70">
          <a href={href('/terms')} className="hover:text-ivory">
            {t('refunds')}
          </a>
          <a href={href('/terms')} className="hover:text-ivory">
            {t('terms')}
          </a>
          <a href={`tel:${tenant.phone.replace(/\s/g, '')}`} className="hover:text-ivory">
            {t('contact')}
          </a>
          <span className="flex items-center gap-2 text-ivory/50">
            {t('powered_by')}
            <span className="brand text-[12px] tracking-[0.14em] text-champagne">MOVENA</span>
          </span>
        </div>
      </div>
    </footer>
  )
}
