// Dipakai web dan server. Server butuh akhiran .js di import.
import type { Rule, Target } from './countdown.js'
import { isIsoDate } from './dates.js'

export type Data = { targets: Target[]; rules: Rule[] }
export const emptyData: Data = { targets: [], rules: [] }

/** Menambahkan isi `extra` yang belum ada di `data`. */
export function mergeData(data: Data, extra: Data): Data {
  const missing = <T extends { id: string }>(have: T[], more: T[]) => more.filter((m) => !have.some((h) => h.id === m.id))
  return { targets: [...data.targets, ...missing(data.targets, extra.targets)], rules: [...data.rules, ...missing(data.rules, extra.rules)] }
}

const isText = (v: unknown): v is string => typeof v === 'string' && !v.includes('\0')
const isFlag = (v: unknown): v is boolean => typeof v === 'boolean'

function isTarget(v: any): v is Target {
  return !!v && isText(v.id) && !!v.id && isText(v.name) && isIsoDate(v.date) && isText(v.time) && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.time)
    && isIsoDate(v.created) && isFlag(v.custom) && (v.custom ? isIsoDate(v.start) : isText(v.start))
}
function isRule(v: any): v is Rule {
  return !!v && isText(v.id) && !!v.id && isText(v.targetId) && isText(v.name) && Array.isArray(v.days) && v.days.length > 0
    && v.days.every((d: unknown) => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6) && isFlag(v.skipNational) && isFlag(v.skipJoint)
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
