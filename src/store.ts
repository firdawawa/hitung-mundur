import type { Rule, Target } from './countdown'
import { emptyData, parseData, type Data } from './data'
import { dayIndex, isoOf } from './dates'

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

/** Contoh untuk pengunjung yang belum membuat apa pun. Hanya ditampilkan, tidak pernah disimpan. */
export function sampleData(today: string): Data {
  const year = Number(today.slice(0, 4))
  const date = `${today < `${year}-08-17` ? year : year + 1}-08-17`
  const start = isoOf(dayIndex(today) - 60)
  const rule = { ...blankRule('contoh'), skipNational: false }
  return {
    targets: [{ ...blankTarget(today), id: 'contoh', name: 'Hari Kemerdekaan', date, custom: true, start }],
    rules: [
      { ...rule, id: 'contoh-1', name: 'Total keseluruhan', days: ALL },
      { ...rule, id: 'contoh-2', name: 'Hari kerja tanpa libur nasional', skipNational: true },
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

export function loadData(): Data {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) return emptyData
    const data = parseData(raw)
    if (data) return dropOldStarter(data)
    // Jangan menimpa data yang tidak terbaca: simpan salinannya dulu.
    localStorage.setItem(BROKEN_KEY, raw)
  } catch {
    // localStorage diblokir browser
  }
  return emptyData
}

/** false kalau browser menolak menyimpan. */
export function saveData(data: Data): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
