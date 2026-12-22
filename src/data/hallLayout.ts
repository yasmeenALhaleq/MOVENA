import type { HallType, SectionId } from './catalog'

/** Seat map of a hall. In the product this comes from the admin seat-layout editor (A3);
 *  the 3D hall and the 2D map are both generated from it. */
export type RowDef = { letter: string; section: SectionId; seats: number; recliner: boolean }
export type Layout = { rows: RowDef[]; sections: SectionId[] }

export type Seat = {
  id: string // "F7"
  row: string
  n: number
  section: SectionId
  recliner: boolean
}

export function layoutFor(type: HallType): Layout {
  if (type === 'vip') {
    const rows: RowDef[] = 'ABCDEF'.split('').map((l, i) => ({
      letter: l,
      section: i < 2 ? 'front' : i < 4 ? 'standard' : 'premium',
      seats: 8,
      recliner: true,
    }))
    return { rows, sections: ['front', 'standard', 'premium'] }
  }
  // dolby + standard: A–C front, D–J standard, K–L premium recliners (matches the Figma hall)
  const rows: RowDef[] = 'ABCDEFGHJKL'.split('').map((l, i) => ({
    letter: l,
    section: i < 3 ? 'front' : i < 9 ? 'standard' : 'premium',
    seats: i < 9 ? 14 : 8,
    recliner: i >= 9,
  }))
  return { rows, sections: ['front', 'standard', 'premium'] }
}

export function seatsOf(layout: Layout): Seat[] {
  const out: Seat[] = []
  for (const r of layout.rows) for (let n = 1; n <= r.seats; n++) out.push({ id: r.letter + n, row: r.letter, n, section: r.section, recliner: r.recliner })
  return out
}

/** "F7" → "F·07" (the signature seat code) */
export const seatCode = (id: string) => {
  const m = id.match(/^([A-Z])(\d+)$/)
  return m ? `${m[1]}·${m[2].padStart(2, '0')}` : id
}

/* Deterministic demo occupancy per showtime */
function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

export function occupancy(showId: string, seats: Seat[], hourOfDay: number) {
  let x = hash(showId) || 1
  const rnd = () => ((x = Math.imul(x ^ (x >>> 15), 2246822507) ^ Math.imul(x ^ (x >>> 13), 3266489909)), (x >>> 0) / 4294967296)
  const fill = hourOfDay >= 19 ? 0.55 : hourOfDay >= 16 ? 0.4 : 0.22
  const booked = new Set<string>()
  const held = new Set<string>()
  for (const s of seats) {
    // centre seats sell first
    const rowCount = s.recliner ? 8 : 14
    const centre = 1 - Math.abs(s.n - (rowCount + 1) / 2) / (rowCount / 2)
    const p = fill * (0.55 + centre * 0.8)
    const r = rnd()
    if (r < p) booked.add(s.id)
    else if (r < p + 0.02) held.add(s.id)
  }
  return { booked, held }
}
