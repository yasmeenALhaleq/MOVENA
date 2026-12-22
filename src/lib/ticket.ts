import qrcode from 'qrcode-generator'
import { showById } from '../data/schedule'
import { movieById, branchById } from '../data/catalog'
import type { Booking } from '../state/store'

/** QR payload checked by the staff device. Signed server-side in production. */
export const qrPayload = (b: Booking) => `MOVENA|${b.code}|${b.showId}|${b.seats.join(',')}`

export function qrPath(text: string) {
  const q = qrcode(0, 'M')
  q.addData(text)
  q.make()
  const n = q.getModuleCount()
  let d = ''
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
  return { d, n }
}

export function downloadIcs(b: Booking, lang: 'ar' | 'en') {
  const show = showById(b.showId)!
  const m = movieById(show.movieId)
  const br = branchById(show.branchId)
  const s = new Date(show.start)
  const e = new Date(s.getTime() + m.minutes * 60000)
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MOVENA//Booking//EN',
    'BEGIN:VEVENT',
    `UID:${b.code}@movena`,
    `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(s)}`,
    `DTEND:${f(e)}`,
    `SUMMARY:${m.title[lang]}`,
    `LOCATION:${br.name[lang]} – ${br.address[lang]}`,
    `DESCRIPTION:${b.code} · ${b.seats.join(' ')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${b.code}.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
