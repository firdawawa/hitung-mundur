import {
  DAY, DAY_NAMES, HOUR, MONTH_NAMES, WEEK,
  dayIndex, durationText, isIsoDate, longDate, partsOf, shortDate, shortDateYear, split, weekday,
} from './dates'
import { FIRST_YEAR, LAST_YEAR, jointLeave, nationalHolidays } from './holidays'

export type Target = {
  id: string
  name: string
  date: string
  time: string
  created: string
  /** true: progres dimulai dari `start`, false: dari `created`. */
  custom: boolean
  start: string
}

export type Rule = {
  id: string
  targetId: string
  name: string
  /** 0 = Minggu ... 6 = Sabtu */
  days: number[]
  skipNational: boolean
  skipJoint: boolean
  skipDates: string[]
  pinned: boolean
}

/** Alasan sebuah hari tidak dihitung. `null` berarti dihitung. */
export type SkipReason = 'day' | 'national' | 'joint' | 'date' | null

export const startDay = (t: Target) => dayIndex(t.custom ? t.start : t.created)
export const endTime = (t: Target) => Date.parse(`${t.date}T${t.time}:00Z`)
export const targetTitle = (t: Target) =>
  t.name ? `${t.name}, ${longDate(dayIndex(t.date))}` : longDate(dayIndex(t.date))

export function skipReason(rule: Rule, day: number): SkipReason {
  if (!rule.days.includes(weekday(day))) return 'day'
  if (rule.skipNational && nationalHolidays.has(day)) return 'national'
  if (rule.skipJoint && jointLeave.has(day)) return 'joint'
  if (rule.skipDates.some((d) => dayIndex(d) === day)) return 'date'
  return null
}

export const holidayName = (day: number) => nationalHolidays.get(day) ?? jointLeave.get(day)

export type Tally = { all: number; counted: number; day: number; national: number; joint: number; date: number }

/** Membagi rentang waktu ke dalam yang dihitung dan alasan yang tidak dihitung. */
export function tally(rule: Rule, from: number, to: number): Tally {
  const sum: Tally = { all: Math.max(0, to - from), counted: 0, day: 0, national: 0, joint: 0, date: 0 }
  for (let i = Math.floor(from / DAY); i * DAY < to; i++) {
    sum[skipReason(rule, i) ?? 'counted'] += Math.min((i + 1) * DAY, to) - Math.max(i * DAY, from)
  }
  return sum
}

const sameDays = (a: number[], b: number[]) => a.length === b.length && b.every((d) => a.includes(d))

export function daysText(days: number[]) {
  const list = WEEK.filter((d) => days.includes(d))
  if (!list.length) return 'Belum ada hari'
  if (list.length === 7) return 'Semua hari'
  if (sameDays(list, [6, 0])) return 'Sabtu–Minggu'
  const first = WEEK.indexOf(list[0])
  const last = WEEK.indexOf(list[list.length - 1])
  if (list.length > 2 && last - first === list.length - 1) return `${DAY_NAMES[list[0]]}–${DAY_NAMES[list[list.length - 1]]}`
  return list.map((d) => DAY_NAMES[d]).join(', ')
}

export function ruleText(rule: Rule) {
  const minus: string[] = []
  if (rule.skipNational) minus.push('libur nasional')
  if (rule.skipJoint) minus.push('cuti bersama')
  if (rule.skipDates.length) minus.push(`${rule.skipDates.length} tanggal lain`)
  const last = minus.pop()
  if (!last) return daysText(rule.days)
  return `${daysText(rule.days)}, tanpa ${minus.length ? `${minus.join(', ')} dan ` : ''}${last}`
}

export type View = ReturnType<typeof viewOf>

export function viewOf(rule: Rule, target: Target, now: number) {
  const start = startDay(target)
  const end = endTime(target)
  const today = Math.floor(now / DAY)
  const done = end <= now
  const left = tally(rule, Math.min(now, end), end)
  const past = tally(rule, start * DAY, Math.min(now, end))
  const total = past.counted + left.counted
  // Sisa dibulatkan ke jam, lalu "sudah lewat" mengikuti, supaya keduanya selalu pas dengan total.
  const leftHours = Math.floor(left.counted / HOUR) * HOUR
  const running = !done && skipReason(rule, today) === null

  let next = today + 1
  while (next * DAY < end && skipReason(rule, next) !== null) next++
  const status = done
    ? 'Sudah sampai di tanggal target'
    : running
      ? 'Sedang berjalan'
      : next * DAY < end
        ? `Jeda hari ini, jalan lagi ${DAY_NAMES[weekday(next)]} ${shortDate(next)}`
        : 'Tidak ada lagi hari yang dihitung'

  return {
    rule,
    target,
    name: rule.name || ruleText(rule),
    text: ruleText(rule),
    ...split(left.counted),
    left,
    start,
    endDay: Math.ceil(end / DAY),
    goalDay: Math.floor(end / DAY),
    now,
    today,
    running,
    done,
    /** Hari berikutnya yang dihitung, atau null kalau tidak ada lagi. */
    nextDay: next * DAY < end ? next : null,
    status,
    percent: done ? 100 : total ? Math.floor((past.counted / total) * 100) : 0,
    pastText: durationText(total - leftHours),
    leftText: durationText(leftHours),
    totalText: durationText(total),
    missingHolidays:
      (rule.skipNational || rule.skipJoint) &&
      (start < dayIndex(`${FIRST_YEAR}-01-01`) || Math.ceil(end / DAY) > dayIndex(`${LAST_YEAR + 1}-01-01`)),
  }
}

export function breakdown(view: View) {
  const { rule, left } = view
  const rows = [{ label: 'Semua hari sampai target', value: durationText(left.all) }]
  const minus = (label: string, ms: number) => rows.push({ label: `Dikurangi ${label}`, value: `− ${durationText(ms)}` })
  const others = WEEK.filter((d) => !rule.days.includes(d))
  if (others.length) minus(daysText(others), left.day)
  if (rule.skipNational) minus('libur nasional', left.national)
  if (rule.skipJoint) minus('cuti bersama', left.joint)
  if (rule.skipDates.length) minus('tanggal lain', left.date)
  rows.push({ label: 'Sisa yang dihitung', value: durationText(left.counted) })
  return rows
}

/** Libur yang masih akan mengurangi sisa waktu. */
export function upcomingHolidays(view: View) {
  const list: { day: number; label: string; name: string }[] = []
  for (let i = Math.max(view.today, view.start); i < view.endDay; i++) {
    const reason = skipReason(view.rule, i)
    if (!reason || reason === 'day') continue
    const name = reason === 'national' ? nationalHolidays.get(i) : reason === 'joint' ? jointLeave.get(i) : undefined
    list.push({ day: i, label: `${DAY_NAMES[weekday(i)].slice(0, 3)}, ${shortDate(i)}`, name: name ?? 'Tanggal pribadi' })
  }
  return list
}

export function passedText(view: View) {
  const until = Math.min(view.today, view.endDay)
  const gone = Math.max(0, until - view.start)
  let counted = 0
  for (let i = view.start; i < until; i++) if (skipReason(view.rule, i) === null) counted++
  const since = `${gone} hari sudah lewat sejak ${shortDateYear(view.start)}`
  return counted < gone ? `${since}, ${counted} di antaranya dihitung.` : `${since}.`
}

export type CellKind = 'plain' | 'past' | 'left' | 'past-skip' | 'skip' | 'past-holiday' | 'holiday' | 'goal'
export type Cell = { day: number; date: number; kind: CellKind; today: boolean; title: string }
export const MAX_MONTHS = 24

const CELL_TITLES: Partial<Record<CellKind, string>> = {
  past: 'Sudah lewat',
  left: 'Sisa',
  'past-skip': 'Sudah lewat, tidak dihitung',
  skip: 'Tidak dihitung',
  goal: 'Tanggal target',
}

export function calendar(view: View) {
  const from = partsOf(view.start)
  const to = partsOf(view.goalDay)
  const first = from.year * 12 + from.month
  const last = to.year * 12 + to.month
  const months = []
  for (let k = first; k <= last && k < first + MAX_MONTHS; k++) {
    const year = Math.floor(k / 12)
    const month = k % 12
    const start = Date.UTC(year, month, 1) / DAY
    const length = Date.UTC(year, month + 1, 1) / DAY - start
    const cells: Cell[] = []
    for (let i = start; i < start + length; i++) {
      const gone = i < view.today
      const reason = skipReason(view.rule, i)
      const kind: CellKind =
        i === view.goalDay ? 'goal'
          : i < view.start || i >= view.endDay ? 'plain'
            : reason === null ? (gone ? 'past' : 'left')
              : reason === 'day' ? (gone ? 'past-skip' : 'skip')
                : gone ? 'past-holiday' : 'holiday'
      const title = kind === 'holiday' || kind === 'past-holiday' ? holidayName(i) ?? 'Tanggal pribadi' : CELL_TITLES[kind] ?? ''
      cells.push({ day: i, date: i - start + 1, kind, today: i === view.today, title })
    }
    months.push({ key: k, name: `${MONTH_NAMES[month]} ${year}`, blanks: (weekday(start) + 6) % 7, cells })
  }
  return { months, cut: last - first >= MAX_MONTHS }
}

export type TargetErrors = { date?: string; start?: string }
const MAX_DAYS = 3660

export function checkTarget(t: Target, today: number): TargetErrors {
  const near = (d: string) => isIsoDate(d) && Math.abs(dayIndex(d) - today) <= MAX_DAYS
  const errors: TargetErrors = {}
  if (!t.date) errors.date = 'Isi tanggal target dulu.'
  else if (!near(t.date)) errors.date = 'Pilih tanggal target paling jauh 10 tahun dari sekarang.'
  if (t.custom) {
    if (!t.start) errors.start = 'Isi tanggal mulai dulu.'
    else if (!near(t.start)) errors.start = 'Pilih tanggal mulai paling lama 10 tahun lalu.'
    else if (dayIndex(t.start) > today) errors.start = 'Tanggal mulai tidak boleh setelah hari ini.'
  }
  if (!errors.date && !errors.start && endTime(t) <= startDay(t) * DAY) {
    errors.date = 'Tanggal target harus setelah tanggal mulai.'
  }
  return errors
}

/** Yang terdekat dulu, yang sudah lewat paling akhir. */
export const sortTargets = (targets: Target[], now: number) =>
  [...targets].sort((a, b) => Number(endTime(a) <= now) - Number(endTime(b) <= now) || endTime(a) - endTime(b))
