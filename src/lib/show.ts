import { branchById, movieById, type SectionId } from '../data/catalog'
import { hallOf, sectionPrice, type Showtime } from '../data/schedule'
import { layoutFor, occupancy, seatsOf } from '../data/hallLayout'

const cache = new Map<string, ReturnType<typeof compute>>()

function compute(show: Showtime, ownSeats: string[]) {
  const hall = hallOf(show)
  const layout = layoutFor(hall.type)
  const seats = seatsOf(layout)
  const { booked, held } = occupancy(show.id, seats, new Date(show.start).getHours())
  ownSeats.forEach((s) => booked.add(s))
  const sections = layout.sections.map((id: SectionId) => {
    const ss = seats.filter((s) => s.section === id)
    const left = ss.filter((s) => !booked.has(s.id) && !held.has(s.id)).length
    return { id, total: ss.length, left, ...sectionPrice(hall.type, id, show.start) }
  })
  const left = sections.reduce((a, s) => a + s.left, 0)
  return { show, hall, layout, seats, booked, held, sections, left, total: seats.length, movie: movieById(show.movieId), branch: branchById(show.branchId) }
}

/** Everything a screen needs to know about one showtime. `own` = seats already bought by this user. */
export function showInfo(show: Showtime, own: string[] = []) {
  const k = show.id + '|' + own.join(',')
  let v = cache.get(k)
  if (!v) {
    v = compute(show, own)
    cache.set(k, v)
  }
  return v
}
export type ShowInfo = ReturnType<typeof showInfo>
