import type { Rule, Target } from './countdown'
import { emptyData, parseData, type Data } from './data'
import { dayIndex, isoOf } from './dates'
import { nationalHolidays } from './holidays'

export const STORAGE_KEY = 'hitung-mundur:v1'
const BROKEN_KEY = 'hitung-mundur:rusak'

const ALL = [0, 1, 2, 3, 4, 5, 6]
const WORK = [1, 2, 3, 4, 5]

let counter = 0
export const newId = () => `${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const blankTarget = (today: string): Target => ({
  id: '', name: '', date: '', time: '00:00', created: today, custom: false, start: '',
})
export const blankRule = (targetId = ''): Rule => ({
  id: '', targetId, name: '', days: WORK, skipNational: true, skipJoint: false, skipDates: [], pinned: true,
})

/** Hari besar yang dikenal semua orang. Lebaran diambil dari data libur karena tanggalnya berubah tiap tahun. */
function famousDays(year: number) {
  const eid = [...nationalHolidays].find(([day, name]) => /idul ?fitri/i.test(name) && isoOf(day).startsWith(`${year}`))
  return [
    { name: 'Tahun Baru', date: `${year}-01-01` },
    ...(eid ? [{ name: 'Lebaran', date: isoOf(eid[0]) }] : []),
    { name: 'Hari Kemerdekaan', date: `${year}-08-17` },
    { name: 'Natal', date: `${year}-12-25` },
  ]
}

/** Dua hari besar terdekat sebagai contoh untuk pengunjung baru. Hanya ditampilkan, tidak pernah disimpan. */
export function sampleData(today: string): Data {
  const year = Number(today.slice(0, 4))
  // Minimal 2 minggu lagi, supaya angkanya masih menarik dilihat.
  const soon = isoOf(dayIndex(today) + 14)
  const days = [...famousDays(year), ...famousDays(year + 1)].filter((d) => d.date >= soon).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 2)
  const start = isoOf(dayIndex(today) - 60)
  return {
    targets: days.map((d, i) => ({ ...blankTarget(today), id: `contoh-${i + 1}`, ...d, custom: true, start })),
    // Tiap target punya dua countdown, supaya terlihat satu tanggal bisa dihitung beberapa cara.
    rules: [
      { ...blankRule('contoh-1'), id: 'contoh-1a', name: 'Total keseluruhan', days: ALL, skipNational: false },
      { ...blankRule('contoh-1'), id: 'contoh-1b', name: 'Hari kerja tanpa libur nasional' },
      { ...blankRule('contoh-2'), id: 'contoh-2a', name: 'Total keseluruhan', days: ALL, skipNational: false },
      { ...blankRule('contoh-2'), id: 'contoh-2b', name: 'Senin–Kamis tanpa libur nasional', days: [1, 2, 3, 4] },
    ],
  }
}

// Versi pertama web ini menyimpan 3 target contoh di browser. Yang belum diubah dibuang.
const OLD_TARGETS = ['t1||2027-04-26', 't2|Hari Buruh|2027-05-01', 't3|Akhir tahun|2026-12-31']
const OLD_RULES = [
  'r1|t1|Total keseluruhan|0123456|false|false|', 'r2|t1|Total hari kerja|12345|false|false|',
  'r3|t1|Hari kerja tanpa libur nasional|12345|true|false|', 'r4|t1|Senin–Kamis tanpa libur nasional|1234|true|false|',
  'r5|t2|Total keseluruhan|0123456|false|false|', 'r6|t2|Hari kerja tanpa libur nasional|12345|true|false|',
  'r7|t3|Total keseluruhan|0123456|false|false|', 'r8|t3|Hari kerja bersih|12345|true|true|',
]
export function dropOldStarter(data: Data): Data {
  const rules = data.rules.filter((r) =>
    !OLD_RULES.includes([r.id, r.targetId, r.name, r.days.join(''), r.skipNational, r.skipJoint, r.skipDates.join()].join('|')))
  const targets = data.targets.filter((t) =>
    t.custom || t.time !== '00:00' || !OLD_TARGETS.includes([t.id, t.name, t.date].join('|')) || rules.some((r) => r.targetId === t.id))
  return { targets, rules }
}

/** Tanpa akun, countdown disimpan di browser selama 24 jam sejak perubahan terakhir. */
export const GUEST_MS = 24 * 60 * 60 * 1000
/** `expires` 0 berarti tidak ada yang disimpan. */
export type Guest = { data: Data; expires: number }
export const noGuest: Guest = { data: emptyData, expires: 0 }

/** `null` kalau isinya tidak bisa dibaca. */
export function parseGuest(raw: string, now: number): Guest | null {
  const parsed = parseData(raw)
  if (!parsed) return null
  const data = dropOldStarter(parsed)
  if (!data.targets.length) return noGuest
  // Simpanan dari versi lama belum punya batas waktu: hitung 24 jam mulai sekarang.
  const { expires } = JSON.parse(raw)
  const until = Number.isFinite(expires) ? Math.min(expires, now + GUEST_MS) : now + GUEST_MS
  return until > now ? { data, expires: until } : noGuest
}

export function loadGuest(): Guest {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) return noGuest
    const guest = parseGuest(raw, Date.now())
    if (guest) return guest
    // Jangan menimpa data yang tidak terbaca: simpan salinannya dulu.
    localStorage.setItem(BROKEN_KEY, raw)
  } catch {
    // localStorage diblokir browser
  }
  return noGuest
}

/** false kalau browser menolak menyimpan. */
export function saveGuest({ data, expires }: Guest): boolean {
  try {
    if (data.targets.length) localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, expires }))
    else localStorage.removeItem(STORAGE_KEY)
    return true
  } catch {
    return false
  }
}
