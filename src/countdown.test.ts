import { describe, expect, it } from 'vitest'
import { DAY, dayIndex } from './dates'
import { breakdown, calendar, checkTarget, daysText, passedText, ruleText, sortTargets, tally, upcomingHolidays, viewOf, type Rule, type Target } from './countdown'
import { jointLeave, nationalHolidays } from './holidays'
import { mergeData, parseData } from './data'
import { blankRule, blankTarget, dropOldStarter, GUEST_MS, noGuest, parseGuest, sampleData } from './store'

const at = (iso: string) => Date.parse(`${iso}Z`)
const SUNDAY = at('2026-12-27T10:00:00')
const target = (date: string, more: Partial<Target> = {}): Target =>
  ({ id: 't', name: '', date, time: '00:00', created: '2026-12-01', custom: false, start: '', ...more })
const rule = (more: Partial<Rule> = {}): Rule =>
  ({ id: 'r', targetId: 't', name: '', days: [1, 2, 3, 4, 5], skipNational: false, skipJoint: false, skipDates: [], pinned: true, ...more })
const APRIL = target('2027-04-26')

describe('sisa waktu', () => {
  it.each([
    ['semua hari', rule({ days: [0, 1, 2, 3, 4, 5, 6] }), [119, 14]],
    ['hari kerja', rule(), [85, 0]],
    ['tanpa libur nasional', rule({ skipNational: true }), [79, 0]],
    ['Senin-Kamis tanpa libur nasional', rule({ days: [1, 2, 3, 4], skipNational: true }), [64, 0]],
    ['tanpa cuti bersama juga', rule({ skipNational: true, skipJoint: true }), [74, 0]],
    ['akhir pekan', rule({ days: [0, 6] }), [34, 14]],
  ])('%s ke 26 April 2027', (_, r, [d, h]) => {
    expect(viewOf(r, APRIL, SUNDAY)).toMatchObject({ d, h, m: 0, s: 0 })
  })

  it('berhenti di hari yang tidak dihitung, jalan lagi di hari berikutnya', () => {
    const paused = viewOf(rule(), APRIL, SUNDAY)
    expect(paused.running).toBe(false)
    expect(paused.status).toBe('Jeda hari ini, jalan lagi Senin 28 Des')
    expect(viewOf(rule(), APRIL, SUNDAY + 5 * 3600_000).left.counted).toBe(paused.left.counted)
    expect(viewOf(rule(), APRIL, at('2026-12-28T09:15:30'))).toMatchObject({ running: true, d: 84, h: 14, m: 44, s: 30 })
  })

  it('memperhitungkan jam target', () => {
    expect(viewOf(rule({ days: [0] }), target('2026-12-27', { time: '17:30' }), SUNDAY)).toMatchObject({ d: 0, h: 7, m: 30 })
  })

  it('berhenti di nol setelah target lewat', () => {
    expect(viewOf(rule(), target('2026-12-20'), SUNDAY)).toMatchObject({ d: 0, h: 0, m: 0, s: 0, percent: 100, status: 'Sudah sampai di tanggal target' })
  })

  it('mengurangi tanggal pribadi, tanpa menghitung dua kali', () => {
    const base = rule({ skipNational: true })
    const t = (skipDates: string[]) => viewOf({ ...base, skipDates }, APRIL, SUNDAY).d
    expect(t(['2027-01-04'])).toBe(78)
    expect(t(['2027-01-05'])).toBe(79) // sudah libur nasional
    expect(t(['2027-01-09'])).toBe(79) // Sabtu
  })

  it('semua bagian rincian berjumlah sama dengan totalnya', () => {
    const r = rule({ skipNational: true, skipJoint: true, skipDates: ['2027-01-04'] })
    const s = tally(r, SUNDAY + 1234, at('2027-04-26T13:45:00'))
    expect(s.counted + s.day + s.national + s.joint + s.date).toBe(s.all)
  })
})

describe('progres', () => {
  it('mengikuti aturan hitung', () => {
    expect(viewOf(rule({ skipNational: true }), APRIL, SUNDAY)).toMatchObject({ pastText: '18 hari', leftText: '79 hari', totalText: '97 hari', percent: 18 })
  })
  it('mengikuti tanggal mulai pilihan sendiri tanpa mengubah sisa', () => {
    const v = viewOf(rule(), target('2027-04-26', { custom: true, start: '2026-11-02' }), SUNDAY)
    expect(v).toMatchObject({ d: 85, pastText: '40 hari', totalText: '125 hari' })
  })
  it('lewat + sisa = total, juga saat berjalan', () => {
    const v = viewOf(rule({ days: [0, 1, 2, 3, 4, 5, 6] }), APRIL, at('2026-12-27T02:14:07'))
    expect([v.pastText, v.leftText, v.totalText]).toEqual(['26 hari 3 jam', '119 hari 21 jam', '146 hari'])
  })
  it('0% kalau tidak ada hari yang dihitung', () => {
    expect(viewOf(rule({ days: [3] }), target('2026-12-29', { created: '2026-12-27' }), SUNDAY).percent).toBe(0)
  })
})

describe('detail', () => {
  const v = viewOf(rule({ skipNational: true }), APRIL, SUNDAY)
  it('merinci asal sisa waktu', () => {
    expect(breakdown(v).map((r) => r.value)).toEqual(['119 hari 14 jam', '− 34 hari 14 jam', '− 6 hari', '79 hari'])
    expect(upcomingHolidays(v).map((h) => h.label)).toEqual(['Jum, 1 Jan', 'Sel, 5 Jan', 'Sen, 8 Mar', 'Rab, 10 Mar', 'Kam, 11 Mar', 'Jum, 26 Mar'])
    expect(passedText(v)).toBe('26 hari sudah lewat sejak 1 Des 2026, 18 di antaranya dihitung.')
  })
  it('menandai kalender', () => {
    const { months, cut } = calendar(v)
    const kind = (iso: string) => months.flatMap((m) => m.cells).find((c) => c.day === dayIndex(iso))!.kind
    expect(months.map((m) => m.name)).toEqual(['Desember 2026', 'Januari 2027', 'Februari 2027', 'Maret 2027', 'April 2027'])
    expect(cut).toBe(false)
    expect(['2026-12-21', '2026-12-26', '2026-12-25', '2026-12-28', '2027-01-02', '2027-01-01', '2027-04-26', '2027-04-27'].map(kind))
      .toEqual(['past', 'past-skip', 'past-holiday', 'left', 'skip', 'holiday', 'goal', 'plain'])
    expect(months.map((m) => m.blanks)).toEqual([1, 4, 0, 0, 3])
  })
  it('memberi tahu kalau data libur tidak lengkap', () => {
    const later = target('2028-02-01')
    expect(viewOf(rule({ skipNational: true }), later, SUNDAY).missingHolidays).toBe(true)
    expect(viewOf(rule(), later, SUNDAY).missingHolidays).toBe(false)
    expect(viewOf(rule({ skipNational: true }), target('2028-01-01'), SUNDAY).missingHolidays).toBe(false)
  })
})

describe('teks aturan', () => {
  it('meringkas hari', () => {
    expect([[0, 1, 2, 3, 4, 5, 6], [5, 1, 2, 3, 4], [2, 3, 4, 5], [0, 6], [1, 3], [0, 5, 6], []].map(daysText))
      .toEqual(['Semua hari', 'Senin–Jumat', 'Selasa–Jumat', 'Sabtu–Minggu', 'Senin, Rabu', 'Jumat–Minggu', 'Belum ada hari'])
    expect(ruleText(rule({ skipNational: true, skipJoint: true, skipDates: ['2027-01-04'] })))
      .toBe('Senin–Jumat, tanpa libur nasional, cuti bersama dan 1 tanggal lain')
  })
})

describe('validasi target', () => {
  const today = Math.floor(SUNDAY / DAY)
  it.each([
    [target(''), { date: 'Isi tanggal target dulu.' }],
    [target('0002-04-26'), { date: 'Pilih tanggal target paling jauh 10 tahun dari sekarang.' }],
    [target('2026-11-01'), { date: 'Tanggal target harus setelah tanggal mulai.' }],
    [target('2027-04-26', { custom: true, start: '2027-01-01' }), { start: 'Tanggal mulai tidak boleh setelah hari ini.' }],
    [target('2027-04-26', { custom: true }), { start: 'Isi tanggal mulai dulu.' }],
    [APRIL, {}],
  ])('%#', (t, errors) => expect(checkTarget(t, today)).toEqual(errors))

  it('mengurutkan yang terdekat dulu dan yang lewat paling akhir', () => {
    const list = ['2027-05-01', '2026-12-01', '2027-04-26', '2026-12-31'].map((d) => target(d, { id: d }))
    expect(sortTargets(list, SUNDAY).map((t) => t.id)).toEqual(['2026-12-31', '2027-04-26', '2027-05-01', '2026-12-01'])
  })
})

describe('data', () => {
  it('jumlah libur sesuai SKB: 17 + 8 di 2026, 18 + 8 di 2027', () => {
    const inYear = (m: Map<number, string>, y: number) => [...m.keys()].filter((d) => d >= dayIndex(`${y}-01-01`) && d < dayIndex(`${y + 1}-01-01`)).length
    expect([inYear(nationalHolidays, 2026), inYear(jointLeave, 2026), inYear(nationalHolidays, 2027), inYear(jointLeave, 2027)]).toEqual([17, 8, 18, 8])
  })
  it('contoh: dua hari besar terdekat, minimal 2 minggu lagi, bentuknya sah', () => {
    const names = (today: string) => sampleData(today).targets.map((t) => `${t.name} ${t.date}`)
    expect(names('2026-12-27')).toEqual(['Lebaran 2027-03-10', 'Hari Kemerdekaan 2027-08-17'])
    expect(names('2027-08-03')).toEqual(['Hari Kemerdekaan 2027-08-17', 'Natal 2027-12-25'])
    expect(names('2027-08-04')).toEqual(['Natal 2027-12-25', 'Tahun Baru 2028-01-01'])
    expect(names('2029-02-01')).toHaveLength(2)
    const data = sampleData('2026-12-27')
    expect(data.targets.map((t) => data.rules.filter((r) => r.targetId === t.id).length)).toEqual([2, 2])
    expect(parseData(JSON.stringify(data))).toEqual(data)
  })
  it('simpanan tanpa akun berlaku 24 jam', () => {
    const now = 1_800_000_000_000
    const data = sampleData('2026-12-27')
    const read = (extra: object, at = now) => parseGuest(JSON.stringify({ ...data, ...extra }), at)
    expect(read({ expires: now + 1000 })).toEqual({ data, expires: now + 1000 })
    expect(read({ expires: now })).toEqual(noGuest)
    expect(read({})).toEqual({ data, expires: now + GUEST_MS })
    expect(read({ expires: now + 9 * GUEST_MS })!.expires).toBe(now + GUEST_MS)
    expect(parseGuest('{', now)).toBeNull()
  })
  it('membuang isi awal versi lama, tapi menyimpan yang sudah diubah', () => {
    const t = (id: string, name: string, date: string) => ({ ...blankTarget('2026-12-27'), id, name, date })
    const r = (id: string, targetId: string, name: string, days: number[], skipNational = false) => ({ ...blankRule(targetId), id, name, days, skipNational })
    const old = {
      targets: [t('t1', '', '2027-04-26'), t('t2', 'Hari Buruh', '2027-05-01')],
      rules: [r('r2', 't1', 'Total hari kerja', [1, 2, 3, 4, 5]), { ...r('r6', 't2', 'Hari kerja tanpa libur nasional', [1, 2, 3, 4, 5], true), pinned: false }],
    }
    expect(dropOldStarter(old)).toEqual({ targets: [], rules: [] })
    const mine = r('baru', 't1', 'Punyaku', [1])
    expect(dropOldStarter({ ...old, rules: [...old.rules, mine] })).toEqual({ targets: [old.targets[0]], rules: [mine] })
    const edited = { ...old.rules[0], days: [1, 2] }
    expect(dropOldStarter({ ...old, rules: [edited] })).toEqual({ targets: [old.targets[0]], rules: [edited] })
    const renamed = { ...old.targets[1], name: 'May Day' }
    expect(dropOldStarter({ targets: [renamed], rules: [] }).targets).toEqual([renamed])
  })
  it('menggabungkan data browser ke akun tanpa menimpa atau menggandakan', () => {
    const a = sampleData('2026-12-27')
    const changed = { targets: [{ ...a.targets[0], name: 'Diubah' }], rules: [a.rules[0]] }
    expect(mergeData(changed, a)).toEqual({ targets: [changed.targets[0], a.targets[1]], rules: a.rules })
    expect(mergeData(a, a)).toEqual(a)
  })
  it('menolak data rusak', () => {
    const data = sampleData('2026-12-27')
    expect(parseData('{')).toBeNull()
    expect(parseData('null')).toBeNull()
    expect(parseData(JSON.stringify({ ...data, targets: [{ ...data.targets[0], date: '2027-02-31' }] }))).toBeNull()
    expect(parseData(JSON.stringify({ ...data, rules: [{ ...data.rules[0], days: [9] }] }))).toBeNull()
  })
})
