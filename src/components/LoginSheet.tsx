import { useEffect, useRef, useState } from 'react'
import { Phone } from 'lucide-react'
import { useI18n } from '../i18n/I18n'
import { useStore } from '../state/store'
import { Button, SeatCode, Sheet, HoldTimer } from './ui'

const DEMO_CODE = '2468'

/** Phone + OTP sign-in. Used at payment (seats stay held) and from the header.
 *  The SMS step is simulated in this build; the code is shown on screen. */
export function LoginSheet({ open, onClose, onDone, withSeats }: { open: boolean; onClose: () => void; onDone: () => void; withSeats?: string[] }) {
  const { t } = useI18n()
  const { login } = useStore()
  const [step, setStep] = useState<'phone' | 'code'>('phone')
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const codeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setStep('phone')
      setCode('')
      setErr(null)
    }
  }, [open])
  useEffect(() => {
    if (step === 'code') codeRef.current?.focus()
  }, [step])

  const digits = phone.replace(/\D/g, '')
  const pretty = digits.replace(/^(\d{3})(\d{3})(\d{0,4}).*/, '$1 $2 $3').trim()

  const send = () => {
    if (!/^07[789]\d{7}$/.test(digits)) return setErr(t('invalid_phone'))
    setErr(null)
    setStep('code')
  }
  const verify = () => {
    if (code !== DEMO_CODE) return setErr(t('wrong_code'))
    login(digits)
    onDone()
  }

  return (
    <Sheet open={open} onClose={onClose} label={t('login_title')}>
      <h2 className="text-[20px] font-medium leading-[30px]">{step === 'phone' ? t('login_title') : t('code_title')}</h2>
      {withSeats && withSeats.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-ink-2">
          {withSeats.map((s) => (
            <SeatCode key={s} id={s} />
          ))}
          <span>{t('held_for_you')}</span>
          <HoldTimer />
        </div>
      )}

      {step === 'phone' ? (
        <form
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <label className="block">
            <span className="mb-1.5 block text-[13px] text-ink-2">{t('phone')}</span>
            <span className="flex h-12 items-center gap-2 rounded-control border border-strong bg-card px-3 focus-within:border-burgundy">
              <Phone size={16} strokeWidth={1.75} className="text-ink-3" />
              <input
                dir="ltr"
                inputMode="tel"
                autoComplete="tel"
                autoFocus
                className="num h-full w-full bg-transparent text-[16px] outline-none placeholder:text-ink-3"
                placeholder="079 555 0142"
                value={pretty}
                onChange={(e) => setPhone(e.target.value)}
              />
            </span>
            <span className={err ? 'mt-1.5 block text-[13px] text-negative' : 'mt-1.5 block text-[13px] text-ink-3'}>{err ?? t('phone_hint')}</span>
          </label>
          <Button type="submit" block size="lg">
            {t('send_code')}
          </Button>
          <p className="text-center text-[13px] text-ink-3">{t('no_account')}</p>
        </form>
      ) : (
        <form
          className="mt-5 space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            verify()
          }}
        >
          <p className="text-[14px] text-ink-2">
            {t('code_sent', { p: '' })}
            <span dir="ltr" className="num">
              {pretty}
            </span>
          </p>
          <input
            ref={codeRef}
            dir="ltr"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={4}
            aria-label={t('code_title')}
            className="num h-14 w-full rounded-control border border-strong bg-card text-center text-[24px] tracking-[0.6em] outline-none focus:border-burgundy"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, '').slice(0, 4))
              setErr(null)
            }}
          />
          <p className={err ? 'text-[13px] text-negative' : 'text-[13px] text-ink-3'}>{err ?? t('demo_code', { c: DEMO_CODE })}</p>
          <Button type="submit" block size="lg" disabled={code.length < 4}>
            {t('verify')}
          </Button>
          <button type="button" onClick={() => setStep('phone')} className="mx-auto block text-[13px] text-burgundy underline-offset-4 hover:underline">
            {t('change_number')}
          </button>
        </form>
      )}
    </Sheet>
  )
}
