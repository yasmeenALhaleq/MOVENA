import { useEffect, useState } from 'react'
import { Clock, Info, RotateCcw, UserRound } from 'lucide-react'
import { useI18n } from '../i18n/I18n'
import { showById } from '../data/schedule'
import { showInfo } from '../lib/show'
import { tenant } from '../data/tenant'
import { go, href } from '../lib/router'
import { useStore } from '../state/store'
import { Header } from '../components/Chrome'
import { FlowBar, Summary } from '../components/Summary'
import { LoginSheet } from '../components/LoginSheet'
import { Button, HoldTimer, Price } from '../components/ui'

export function Review() {
  const { t } = useI18n()
  const { draft, lines, totals, user } = useStore()
  const [login, setLogin] = useState(false)
  useEffect(() => {
    if (!draft || !draft.seats.length) go('/')
  }, [draft])
  if (!draft || !draft.seats.length) return null
  const show = showById(draft.showId)!
  const { movie } = showInfo(show)
  const ls = lines()
  const tot = totals()
  const next = () => (user ? go('/payment') : setLogin(true))

  return (
    <>
      <Header />
      <FlowBar title={t('review')} sub={t('review_sub')} step={4} back={href(`/seats/${encodeURIComponent(draft.showId)}`)} />
      <main className="mx-auto grid max-w-[1440px] gap-6 px-4 pb-40 pt-6 md:grid-cols-[1fr_380px] md:px-16 md:pb-16 md:pt-8">
        <div className="min-w-0 space-y-6">
          <Summary showId={draft.showId} lines={ls} fee={tot.fee} />
          <section className="rounded-panel border border-hair bg-card p-4 md:p-6">
            <h2 className="text-[17px] font-medium">{t('before_pay')}</h2>
            <ul className="mt-3 space-y-3 text-[14px] leading-[1.7] text-ink-2">
              <li className="flex gap-3">
                <Clock size={16} strokeWidth={1.75} className="mt-1 shrink-0 text-ink-3" />
                {t('rule_hold', { n: tenant.holdMinutes })}
              </li>
              <li className="flex gap-3">
                <RotateCcw size={16} strokeWidth={1.75} className="mt-1 shrink-0 text-ink-3" />
                {t('rule_cancel')}
              </li>
              <li className="flex gap-3">
                <Info size={16} strokeWidth={1.75} className="mt-1 shrink-0 text-ink-3" />
                {t('rule_age', { r: movie.rating === 'G' ? t('all_ages') : movie.rating })}
              </li>
            </ul>
          </section>
        </div>
        <aside className="md:sticky md:top-24 md:self-start">
          <div className="fixed inset-x-0 bottom-0 z-30 space-y-3 border-t border-hair bg-card/95 p-4 backdrop-blur md:static md:rounded-panel md:border md:p-5">
            <div className="hidden md:block">
              <HoldTimer label />
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-[14px] text-ink-2">{t('amount_due')}</span>
              <Price price={tot.total} size="lg" />
            </div>
            <Button block size="lg" arrow onClick={next}>
              {t('continue_payment')}
            </Button>
            {!user && (
              <p className="flex gap-2 text-[12px] leading-[1.6] text-ink-3">
                <UserRound size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" />
                {t('login_note')}
              </p>
            )}
          </div>
        </aside>
      </main>
      <LoginSheet
        open={login}
        withSeats={draft.seats}
        onClose={() => setLogin(false)}
        onDone={() => {
          setLogin(false)
          go('/payment')
        }}
      />
    </>
  )
}
