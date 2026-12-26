// Semua waktu dihitung sebagai "jam dinding" perangkat yang disimpan seolah-olah UTC.
// Dengan begitu satu hari selalu tepat 24 jam dan tidak terpengaruh zona waktu.
export const DAY = 86_400_000
export const HOUR = 3_600_000

export const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
export const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]
/** Urutan tampil: Senin sampai Minggu. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0]

export const wallClock = (d: Date) =>
  Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds())

/** Nomor hari sejak 1 Januari 1970. */
export const dayIndex = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / DAY
export const isoOf = (day: number) => new Date(day * DAY).toISOString().slice(0, 10)
export const weekday = (day: number) => (((day + 4) % 7) + 7) % 7

export const isIsoDate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(dayIndex(s)) && isoOf(dayIndex(s)) === s

export const partsOf = (day: number) => {
  const d = new Date(day * DAY)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), date: d.getUTCDate() }
}
export const shortDate = (day: number) => {
  const p = partsOf(day)
  return `${p.date} ${MONTH_NAMES[p.month].slice(0, 3)}`
}
export const shortDateYear = (day: number) => `${shortDate(day)} ${partsOf(day).year}`
export const longDate = (day: number) => {
  const p = partsOf(day)
  return `${p.date} ${MONTH_NAMES[p.month]} ${p.year}`
}

export const split = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 }
}
export const durationText = (ms: number) => {
  const { d, h } = split(ms)
  return `${d} hari${h ? ` ${h} jam` : ''}`
}
