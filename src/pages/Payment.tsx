import { useEffect, useRef, useState } from 'react'
import { CreditCard, Lock, ScanLine } from 'lucide-react'
import { useI18n } from '../i18n/I18n'
import { go, href } from '../lib/router'
import { useStore } from '../state/store'
import { Header } from '../components/Chrome'
import { FlowBar, Summary } from '../components/Summary'
import { Button, HoldTimer, cx } from '../components/ui'

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-[13px] text-ink-2">{label}</span>
      {children}
    </label>
  )
}
const input = 'h-12 w-full rounded-control border border-strong bg-card px-3 text-[15px] outline-none focus:border-burgundy'

export function Payment() {
  const { t, money } = useI18n()
  const { draft, lines, totals, user, pay } = useStore()
  const [method, setMethod] = useState<'card' | 'cliq'>('card')
  const [name, setName] = useState('')
  const [num, setNum] = useState('')
  const [exp, setExp] = useState('')
  const [cvv, setCvv] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const paid = useRef(false)

  useEffect(() => {
    if (paid.current) return
    if (!draft || !draft.seats.length) go('/')
    else if (!user) go('/review')
  }, [draft, user])
  if (!draft || !draft.seats.length || !user) return null
  const tot = totals()

  const digits = num.replace(/\D/g, '').slice(0, 16)
  const cardOk = name.trim().length > 2 && digits.length === 16 && /^(0[1-9]|1[0-2])\s?\/\s?\d{2}$/.test(exp) && /^\d{3,4}$/.test(cvv)

  const submit = () => {
    if (method === 'card' && !cardOk) return setErr(t('card_invalid'))
    setErr(null)
    setBusy(true)
    window.setTimeout(() => {
      const b = pay(method)
      if (b) {
        paid.current = true
        go(`/ticket/${b.code}`)
      } else setBusy(false)
    }, 1400)
  }

  const opt = (m: 'card' | 'cliq', icon: React.ReactNode, title: string, sub: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={method === m}
      onClick={() => setMethod(m)}
      className={cx('flex w-full items-center gap-3 rounded-card border p-4 text-start transition-colors', method === m ? 'border-burgundy ring-1 ring-burgundy' : 'border-strong hover:border-ink-3')}
    >
      <span className={cx('h-[18px] w-[18px] shrink-0 rounded-full border', method === m ? 'border-[6px] border-burgundy' : 'border-strong')} />
      <span className="flex-1">
        <span className="block text-[14px] font-medium">{title}</span>
        <span className="block text-[12px] text-ink-3">{sub}</span>
      </span>
      <span className="text-ink-3">{icon}</span>
    </button>
  )

  return (
    <>
      <Header />
      <FlowBar title={t('payment')} step={5} back={href('/review')} />
      <main className="mx-auto grid max-w-[1440px] gap-6 px-4 pb-40 pt-6 md:grid-cols-[1fr_380px] md:px-16 md:pb-16 md:pt-8">
        <form
          id="pay"
          className="min-w-0 space-y-4 rounded-panel border border-hair bg-card p-4 md:p-6"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <h2 className="text-[17px] font-medium">{t('pay_method')}</h2>
          <div role="radiogroup" className="space-y-3">
            {opt('card', <CreditCard size={20} strokeWidth={1.75} />, t('card'), t('card_sub'))}
            {method === 'card' && (
              <div className="grid grid-cols-2 gap-3 rounded-card bg-raised/50 p-3 md:p-4">
                <Field label={t('name_on_card')} className="col-span-2">
                  <input className={input} autoComplete="cc-name" value={name} onChange={(e) => setName(e.target.value)} />
                </Field>
                <Field label={t('card_number')} className="col-span-2">
                  <input
                    className={cx(input, 'num')}
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="cc-number"
                    placeholder="•••• •••• •••• ••••"
                    value={digits.replace(/(\d{4})(?=\d)/g, '$1 ')}
                    onChange={(e) => setNum(e.target.value)}
                  />
                </Field>
                <Field label={t('expiry')}>
                  <input className={cx(input, 'num')} dir="ltr" inputMode="numeric" autoComplete="cc-exp" placeholder="MM / YY" value={exp} onChange={(e) => setExp(e.target.value.replace(/[^\d/ ]/g, '').slice(0, 7))} />
                </Field>
                <Field label={t('cvv')}>
                  <input className={cx(input, 'num')} dir="ltr" inputMode="numeric" autoComplete="cc-csc" placeholder="•••" value={cvv} onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))} />
                </Field>
              </div>
            )}
            {opt('cliq', <ScanLine size={20} strokeWidth={1.75} />, t('cliq'), t('cliq_sub'))}
            {method === 'cliq' && <p className="rounded-card bg-raised/50 p-4 text-[14px] text-ink-2">{t('cliq_alias')}</p>}
          </div>
          {err && <p className="text-[13px] text-negative">{err}</p>}
          <p className="flex gap-2 text-[12px] leading-[1.6] text-ink-3">
            <Lock size={14} strokeWidth={1.75} className="mt-0.5 shrink-0" />
            {t('pay_note')} {t('demo_pay')}
          </p>
        </form>
        <aside className="space-y-4 md:sticky md:top-24 md:self-start">
          <Summary showId={draft.showId} lines={lines()} fee={tot.fee} compact />
          <div className="fixed inset-x-0 bottom-0 z-30 space-y-3 border-t border-hair bg-card/95 p-4 backdrop-blur md:static md:rounded-panel md:border md:p-5">
            <div className="hidden md:block">
              <HoldTimer label />
            </div>
            <Button form="pay" type="submit" block size="lg" disabled={busy}>
              {busy ? t('paying') : t('pay_n', { v: money(tot.total) })}
            </Button>
          </div>
        </aside>
      </main>
    </>
  )
}
