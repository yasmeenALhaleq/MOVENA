import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { strings, type Lang, type StrKey } from './strings'
import { tenant } from '../data/tenant'

type Ctx = {
  lang: Lang
  dir: 'rtl' | 'ltr'
  setLang: (l: Lang) => void
  t: (k: StrKey, vars?: Record<string, string | number>) => string
  /** pick the right side of a {ar,en} pair */
  L: (v: { ar: string; en: string }) => string
  money: (v: number) => string
  cur: string
  dayName: (d: Date, short?: boolean) => string
  monthName: (d: Date) => string
  dateLong: (d: Date) => string
  dateShort: (d: Date) => string
  time: (d: Date) => string
}

const I18nCtx = createContext<Ctx | null>(null)

const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
// Levantine month names, as used in Jordan
const AR_MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول']
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const initialLang = (): Lang => {
  try {
    const q = new URLSearchParams(location.search).get('lang')
    if (q === 'en' || q === 'ar') return q
    const s = localStorage.getItem('movena.lang')
    if (s === 'en' || s === 'ar') return s
  } catch {
    /* storage can be unavailable */
  }
  return 'ar'
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)
  const dir = lang === 'ar' ? 'rtl' : 'ltr'

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
    document.title = `${tenant.name[lang]} · ${lang === 'ar' ? 'احجز مقعدك' : 'Book your seat'}`
  }, [lang, dir])

  const setLang = useCallback((l: Lang) => {
    setLangState(l)
    try {
      localStorage.setItem('movena.lang', l)
    } catch {
      /* ignore */
    }
  }, [])

  const value = useMemo<Ctx>(() => {
    const t = (k: StrKey, vars?: Record<string, string | number>) => {
      let s: string = strings[lang][k] ?? k
      if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b))
      return s
    }
    const cur = tenant.currency[lang]
    const pad = (n: number) => String(n).padStart(2, '0')
    const dayName = (d: Date, short = false) => {
      if (lang === 'ar') return AR_DAYS[d.getDay()]
      return short ? EN_DAYS[d.getDay()].slice(0, 3) : EN_DAYS[d.getDay()]
    }
    const monthName = (d: Date) => (lang === 'ar' ? AR_MONTHS : EN_MONTHS)[d.getMonth()]
    return {
      lang,
      dir,
      setLang,
      t,
      L: (v) => v[lang],
      cur,
      money: (v) => `${v.toFixed(2)} ${cur}`,
      dayName,
      monthName,
      dateLong: (d) => `${dayName(d, true)} ${d.getDate()} ${monthName(d)}`,
      dateShort: (d) => `${dayName(d, true)} ${d.getDate()}`,
      time: (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    }
  }, [lang, dir, setLang])

  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>
}

export function useI18n() {
  const c = useContext(I18nCtx)
  if (!c) throw new Error('useI18n outside provider')
  return c
}
