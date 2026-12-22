import { branches, movies, prices, tuesdayOffer, type Hall, type HallType, type SectionId } from './catalog'

export type Showtime = {
  id: string
  movieId: string
  branchId: string
  hallId: string
  start: string // ISO
}

const pad = (n: number) => String(n).padStart(2, '0')
export const dayKey = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`

export function startOfToday() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

export function nextDays(n = 7) {
  const t = startOfToday()
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(t)
    d.setDate(t.getDate() + i)
    return d
  })
}

/* Programme per branch: movie → list of [hallId, "HH:MM"]. Same programme every day (demo). */
const programme: Record<string, Record<string, [string, string][]>> = {
  abdoun: {
    'last-desert': [['h3', '16:30'], ['h3', '19:00'], ['h3', '21:45'], ['h5', '14:00'], ['h5', '17:15'], ['h5', '20:30']],
    'amman-nights': [['h1', '15:00'], ['h1', '18:00'], ['h1', '21:15']],
    moonshadow: [['h2', '14:30'], ['h2', '17:30'], ['h2', '20:45']],
    'petra-run': [['h4', '16:00'], ['h4', '19:30'], ['h4', '22:00']],
    'house-of-tales': [['h4', '12:00'], ['h4', '14:15']],
    'last-train': [['h5', '22:45'], ['h1', '12:30']],
  },
  sweifieh: {
    'last-desert': [['h1', '15:30'], ['h1', '18:30'], ['h4', '21:00']],
    'amman-nights': [['h2', '17:00'], ['h2', '21:15']],
    moonshadow: [['h3', '16:00'], ['h4', '19:00']],
    'petra-run': [['h3', '19:15'], ['h3', '21:45']],
    'house-of-tales': [['h2', '13:00'], ['h2', '15:00']],
    'last-train': [['h1', '21:30']],
  },
  irbid: {
    'last-desert': [['h1', '16:00'], ['h1', '19:00'], ['h1', '22:00']],
    'amman-nights': [['h2', '18:30'], ['h2', '21:30']],
    moonshadow: [['h3', '17:00'], ['h3', '20:15']],
    'petra-run': [['h4', '18:00'], ['h4', '21:00']],
    'house-of-tales': [['h5', '13:00'], ['h5', '16:00']],
    'last-train': [['h5', '19:30']],
  },
}

export function showtimesFor(movieId: string, branchId: string, day: Date): Showtime[] {
  const list = programme[branchId]?.[movieId] ?? []
  return list
    .map(([hallId, hm]) => {
      const [h, m] = hm.split(':').map(Number)
      const s = new Date(day)
      s.setHours(h, m, 0, 0)
      return { id: `${movieId}~${branchId}~${hallId}~${dayKey(day)}~${hm.replace(':', '')}`, movieId, branchId, hallId, start: s.toISOString() }
    })
    .sort((a, b) => a.start.localeCompare(b.start))
}

export function showById(id: string): Showtime | null {
  const [movieId, branchId, hallId, dk, hm] = id.split('~')
  if (!hm) return null
  const s = new Date(+dk.slice(0, 4), +dk.slice(4, 6) - 1, +dk.slice(6, 8), +hm.slice(0, 2), +hm.slice(2, 4))
  return { id, movieId, branchId, hallId, start: s.toISOString() }
}

export function hallOf(show: Showtime): Hall {
  const b = branches.find((x) => x.id === show.branchId) ?? branches[0]
  return b.halls.find((h) => h.id === show.hallId) ?? b.halls[0]
}

export const isOfferDay = (iso: string) => new Date(iso).getDay() === tuesdayOffer.weekday

export function sectionPrice(type: HallType, section: SectionId, iso: string) {
  const base = prices[type][section]
  const offer = isOfferDay(iso) ? tuesdayOffer.prices[type][section] : null
  return { base, price: offer ?? base, offer: offer !== null }
}

export function minPrice(type: HallType, iso: string) {
  const all = (['front', 'standard', 'premium'] as SectionId[]).map((s) => sectionPrice(type, s, iso))
  return all.reduce((a, b) => (b.price < a.price ? b : a))
}

/** Next upcoming show for the hero ("Next show today") */
export function nextShowToday(movieId = movies[0].id, branchId = 'abdoun') {
  const now = Date.now()
  for (const d of nextDays(2)) {
    const s = showtimesFor(movieId, branchId, d).find((x) => new Date(x.start).getTime() > now + 15 * 60000)
    if (s) return s
  }
  return null
}
