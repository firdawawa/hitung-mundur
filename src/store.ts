import type { Rule, Target } from './countdown'
import { dayIndex, isIsoDate, isoOf } from './dates'

export type Data = { targets: Target[]; rules: Rule[] }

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

export const emptyData: Data = { targets: [], rules: [] }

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

const isText = (v: unknown): v is string => typeof v === 'string'
const isFlag = (v: unknown): v is boolean => typeof v === 'boolean'

function isTarget(v: any): v is Target {
  return !!v && isText(v.id) && !!v.id && isText(v.name) && isIsoDate(v.date) && isText(v.time) && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.time)
    && isIsoDate(v.created) && isFlag(v.custom) && (v.custom ? isIsoDate(v.start) : isText(v.start))
}
function isRule(v: any): v is Rule {
  return !!v && isText(v.id) && !!v.id && isText(v.targetId) && isText(v.name) && Array.isArray(v.days) && v.days.length > 0
    && v.days.every((d: unknown) => ALL.includes(d as number)) && isFlag(v.skipNational) && isFlag(v.skipJoint)
    && Array.isArray(v.skipDates) && v.skipDates.every(isIsoDate) && isFlag(v.pinned)
}

/** `null` kalau isinya tidak bisa dipakai. */
export function parseData(raw: string): Data | null {
  try {
    const v = JSON.parse(raw)
    if (!v || !Array.isArray(v.targets) || !Array.isArray(v.rules)) return null
    if (!v.targets.every(isTarget) || !v.rules.every(isRule)) return null
    const ids = new Set(v.targets.map((t: Target) => t.id))
    return { targets: v.targets, rules: v.rules.filter((r: Rule) => ids.has(r.targetId)) }
  } catch {
    return null
  }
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
