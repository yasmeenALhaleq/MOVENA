/**
 * White-label tenant config. Every cinema that buys MOVENA gets its own copy of this
 * object (later served by the admin "Site customisation" screen, A2).
 * Nothing in the UI should hardcode the cinema name, contacts or brand colours.
 */
export type Tenant = {
  id: string
  name: { ar: string; en: string }
  shortName: { ar: string; en: string }
  wordmark: string
  phone: string
  email: string
  serviceFee: number
  holdMinutes: number
  maxSeats: number
  cancelHoursBefore: number
  currency: { ar: string; en: string }
}

export const tenant: Tenant = {
  id: 'madar',
  name: { ar: 'سينما مدار', en: 'Madar Cinemas' },
  shortName: { ar: 'مدار', en: 'Madar' },
  wordmark: 'MADAR CINEMAS',
  phone: '06 500 0000',
  email: 'hello@madar.example',
  serviceFee: 0.5,
  holdMinutes: 5,
  maxSeats: 8,
  cancelHoursBefore: 2,
  currency: { ar: 'د.أ', en: 'JOD' },
}
