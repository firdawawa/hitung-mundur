import type { Rule, Target } from './countdown'
import { isIsoDate } from './dates'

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

/** Isi awal saat web dibuka pertama kali. */
export function starterData(today: string): Data {
  const target = (id: string, name: string, date: string): Target => ({ ...blankTarget(today), id, name, date })
  const rule = (id: string, targetId: string, name: string, days: number[], skipNational = false, skipJoint = false, pinned = true): Rule =>
    ({ id, targetId, name, days, skipNational, skipJoint, skipDates: [], pinned })
  return {
    targets: [
      target('t1', '', '2027-04-26'),
      target('t2', 'Hari Buruh', '2027-05-01'),
      target('t3', 'Akhir tahun', '2026-12-31'),
    ].filter((t) => t.date > today),
    rules: [
      rule('r1', 't1', 'Total keseluruhan', ALL),
      rule('r2', 't1', 'Total hari kerja', WORK),
      rule('r3', 't1', 'Hari kerja tanpa libur nasional', WORK, true),
      rule('r4', 't1', 'Senin–Kamis tanpa libur nasional', [1, 2, 3, 4], true, false, false),
      rule('r5', 't2', 'Total keseluruhan', ALL),
      rule('r6', 't2', 'Hari kerja tanpa libur nasional', WORK, true),
      rule('r7', 't3', 'Total keseluruhan', ALL),
      rule('r8', 't3', 'Hari kerja bersih', WORK, true, true),
    ].filter((r) => ({ t1: '2027-04-26', t2: '2027-05-01', t3: '2026-12-31' })[r.targetId]! > today),
  }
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

export function loadData(today: string): Data {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) return starterData(today)
    const data = parseData(raw)
    if (data) return data
    // Jangan menimpa data yang tidak terbaca: simpan salinannya dulu.
    localStorage.setItem(BROKEN_KEY, raw)
  } catch {
    // localStorage diblokir browser
  }
  return starterData(today)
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
