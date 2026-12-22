import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { tenant } from '../data/tenant'
import { hallOf, sectionPrice, showById, startOfToday } from '../data/schedule'
import { layoutFor, seatsOf, type Seat } from '../data/hallLayout'

export type Line = { seat: string; section: Seat['section']; base: number; price: number }
export type Booking = {
  code: string
  showId: string
  seats: string[]
  lines: Line[]
  fee: number
  total: number
  saved: number
  status: 'confirmed' | 'cancelled'
  phone: string
  method: 'card' | 'cliq'
  createdAt: string
}
export type Draft = { showId: string; seats: string[]; holdUntil: number | null }
export type User = { phone: string }

type Store = {
  draft: Draft | null
  user: User | null
  bookings: Booking[]
  toast: string | null
  showToast: (m: string) => void
  startShow: (showId: string) => void
  toggleSeat: (seatId: string) => 'added' | 'removed' | 'max'
  setSeats: (ids: string[]) => void
  clearDraft: () => void
  lines: () => Line[]
  totals: () => { sub: number; fee: number; total: number; saved: number }
  login: (phone: string) => void
  logout: () => void
  pay: (method: 'card' | 'cliq') => Booking | null
  cancel: (code: string) => void
}

const Ctx = createContext<Store | null>(null)
const read = <T,>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem(k)
    return v ? (JSON.parse(v) as T) : d
  } catch {
    return d
  }
}
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* ignore */
  }
}

const makeCode = () => {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = 'MV-'
  for (let i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)]
  return s
}

export function linesFor(showId: string, seatIds: string[]): Line[] {
  const show = showById(showId)
  if (!show) return []
  const hall = hallOf(show)
  const seats = seatsOf(layoutFor(hall.type))
  return seatIds.map((id) => {
    const s = seats.find((x) => x.id === id)!
    const p = sectionPrice(hall.type, s.section, show.start)
    return { seat: id, section: s.section, base: p.base, price: p.price }
  })
}

/** Demo history so "My bookings" isn't empty on first sign-in */
function seedPast(phone: string): Booking[] {
  const t = startOfToday()
  const mk = (daysAgo: number, movie: string, branch: string, hall: string, hm: string, seat: string): Booking => {
    const d = new Date(t)
    d.setDate(t.getDate() - daysAgo)
    const dk = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
    const showId = `${movie}~${branch}~${hall}~${dk}~${hm}`
    const lines = linesFor(showId, [seat])
    const sub = lines.reduce((a, l) => a + l.price, 0)
    return { code: makeCode(), showId, seats: [seat], lines, fee: tenant.serviceFee, total: sub + tenant.serviceFee, saved: 0, status: 'confirmed', phone, method: 'card', createdAt: d.toISOString() }
  }
  return [mk(17, 'amman-nights', 'sweifieh', 'h2', '2115', 'G4'), mk(27, 'moonshadow', 'abdoun', 'h2', '1730', 'E9'), mk(44, 'house-of-tales', 'irbid', 'h5', '1600', 'C5')]
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft | null>(() => read('movena.draft', null))
  const [user, setUser] = useState<User | null>(() => read('movena.user', null))
  const [bookings, setBookings] = useState<Booking[]>(() => read('movena.bookings', []))
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number>()

  useEffect(() => write('movena.draft', draft), [draft])
  useEffect(() => write('movena.user', user), [user])
  useEffect(() => write('movena.bookings', bookings), [bookings])

  const showToast = useCallback((m: string) => {
    setToast(m)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 4200)
  }, [])

  const startShow = useCallback((showId: string) => {
    setDraft((d) => (d && d.showId === showId ? d : { showId, seats: [], holdUntil: null }))
  }, [])

  const toggleSeat = useCallback(
    (seatId: string): 'added' | 'removed' | 'max' => {
      const d = draft
      if (!d) return 'max'
      if (d.seats.includes(seatId)) {
        const seats = d.seats.filter((s) => s !== seatId)
        setDraft({ ...d, seats, holdUntil: seats.length ? d.holdUntil : null })
        return 'removed'
      }
      if (d.seats.length >= tenant.maxSeats) return 'max'
      setDraft({ ...d, seats: [...d.seats, seatId], holdUntil: d.holdUntil ?? Date.now() + tenant.holdMinutes * 60000 })
      return 'added'
    },
    [draft],
  )

  const setSeats = useCallback((ids: string[]) => setDraft((d) => (d ? { ...d, seats: ids, holdUntil: ids.length ? d.holdUntil : null } : d)), [])
  const clearDraft = useCallback(() => setDraft(null), [])

  const lines = useCallback(() => (draft ? linesFor(draft.showId, draft.seats) : []), [draft])
  const totals = useCallback(() => {
    const ls = lines()
    const sub = ls.reduce((a, l) => a + l.price, 0)
    const saved = ls.reduce((a, l) => a + (l.base - l.price), 0)
    const fee = ls.length ? tenant.serviceFee : 0
    return { sub, fee, total: sub + fee, saved }
  }, [lines])

  const login = useCallback((phone: string) => {
    setUser({ phone })
    setBookings((b) => (b.some((x) => x.phone === phone) ? b : [...b, ...seedPast(phone)]))
  }, [])
  const logout = useCallback(() => setUser(null), [])

  const pay = useCallback(
    (method: 'card' | 'cliq') => {
      if (!draft || !user || !draft.seats.length) return null
      const ls = linesFor(draft.showId, draft.seats)
      const sub = ls.reduce((a, l) => a + l.price, 0)
      const b: Booking = {
        code: makeCode(),
        showId: draft.showId,
        seats: draft.seats,
        lines: ls,
        fee: tenant.serviceFee,
        total: sub + tenant.serviceFee,
        saved: ls.reduce((a, l) => a + (l.base - l.price), 0),
        status: 'confirmed',
        phone: user.phone,
        method,
        createdAt: new Date().toISOString(),
      }
      setBookings((x) => [b, ...x])
      setDraft(null)
      return b
    },
    [draft, user],
  )

  const cancel = useCallback((code: string) => setBookings((x) => x.map((b) => (b.code === code ? { ...b, status: 'cancelled' } : b))), [])

  const value = useMemo(
    () => ({ draft, user, bookings, toast, showToast, startShow, toggleSeat, setSeats, clearDraft, lines, totals, login, logout, pay, cancel }),
    [draft, user, bookings, toast, showToast, startShow, toggleSeat, setSeats, clearDraft, lines, totals, login, logout, pay, cancel],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useStore outside provider')
  return c
}

/** Seconds left on the seat hold, null when nothing is held */
export function useHold() {
  const { draft } = useStore()
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!draft?.holdUntil) return
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [draft?.holdUntil])
  if (!draft?.holdUntil) return null
  return Math.max(0, Math.round((draft.holdUntil - now) / 1000))
}
