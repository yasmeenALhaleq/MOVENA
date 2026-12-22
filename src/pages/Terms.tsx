import { useI18n } from '../i18n/I18n'
import { tenant } from '../data/tenant'
import { Header, Footer } from '../components/Chrome'

export function Terms() {
  const { t, lang } = useI18n()
  const ar = lang === 'ar'
  return (
    <>
      <Header />
      <main className="mx-auto max-w-[720px] px-5 py-12 md:py-16">
        <h1 className="text-[28px] font-medium">{t('refunds')}</h1>
        <div className="mt-6 space-y-4 text-[15px] leading-[1.8] text-ink-2">
          <p>{t('rule_cancel')}</p>
          <p>{t('rule_hold', { n: tenant.holdMinutes })}</p>
          <p>
            {ar
              ? 'يُسترد المبلغ إلى طريقة الدفع نفسها خلال 3 إلى 7 أيام عمل، حسب البنك.'
              : 'Refunds go back to the same payment method within 3 to 7 working days, depending on your bank.'}
          </p>
          <p>
            {ar ? 'للمساعدة اتصل على ' : 'For help call '}
            <a dir="ltr" className="num text-burgundy" href={`tel:${tenant.phone.replace(/\s/g, '')}`}>
              {tenant.phone}
            </a>
          </p>
        </div>
      </main>
      <Footer />
    </>
  )
}
