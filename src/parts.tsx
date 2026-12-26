import { useState } from 'react'
import { DAY_NAMES, dayIndex, longDate, shortDate, weekday } from './dates'
import { nationalHolidays } from './holidays'
import type { Target, View } from './countdown'

export const pad = (n: number) => String(n).padStart(2, '0')
export const clockText = (v: View) => `${pad(v.h)}:${pad(v.m)}:${pad(v.s)}`

/** Judul target: nama kalau ada, kalau tidak tanggalnya. */
export function targetHeading(t: Target) {
  const day = dayIndex(t.date)
  const time = t.time === '00:00' ? '' : `, pukul ${t.time}`
  return t.name
    ? { title: t.name, sub: `${DAY_NAMES[weekday(day)]}, ${longDate(day)}${time}` }
    : { title: longDate(day), sub: `${DAY_NAMES[weekday(day)]}${time}` }
}

/** Tanggal besar, merah kalau hari Minggu atau libur nasional seperti di kalender. */
export function BigDate({ target }: { target: Target }) {
  const day = dayIndex(target.date)
  const red = weekday(day) === 0 || nationalHolidays.has(day)
  return <div className={`big-date${red ? ' red' : ''}`} aria-hidden="true">{Number(target.date.slice(8))}</div>
}

/** Lembar kalender untuk satu target. */
export function Leaf({ target }: { target: Target }) {
  const day = dayIndex(target.date)
  return (
    <div className="leaf">
      <div className="leaf-top">{longDate(day).replace(/^\d+ /, '')}</div>
      <BigDate target={target} />
      <div className="leaf-text">
        <h2>{target.name || DAY_NAMES[weekday(day)]}</h2>
        <p className="muted small">{[target.name && DAY_NAMES[weekday(day)], target.time !== '00:00' && `pukul ${target.time}`].filter(Boolean).join(', ')}</p>
      </div>
    </div>
  )
}

/** Baris kecil di bawah jumlah hari: jam berjalan, atau kapan jalan lagi. */
export function shortStatus(v: View) {
  if (v.running) return clockText(v)
  if (v.done) return 'sudah sampai'
  if (v.nextDay === null) return 'selesai dihitung'
  const rest = v.h || v.m || v.s ? `${clockText(v)}, ` : ''
  return `${rest}jeda sampai ${DAY_NAMES[weekday(v.nextDay)]}${v.nextDay - v.today > 6 ? ` ${shortDate(v.nextDay)}` : ''}`
}

export const Bar = ({ percent }: { percent: number }) => (
  <div className="bar" role="img" aria-label={`${percent}% sudah lewat`}>
    <i style={{ width: `${percent}%` }} />
  </div>
)

export const Remaining = ({ view }: { view: View }) => (
  <div className="remaining">
    <div><b>{view.d}</b> hari</div>
    <div className="small muted">{shortStatus(view)}</div>
  </div>
)

export const PinButton = ({ view, onToggle }: { view: View; onToggle: (id: string, pinned: boolean) => void }) => (
  <button
    type="button"
    className="icon-btn"
    aria-pressed={view.rule.pinned}
    aria-label={`Pin ${view.name} ke Beranda`}
    title={view.rule.pinned ? 'Lepas dari Beranda' : 'Pin ke Beranda'}
    onClick={() => onToggle(view.rule.id, !view.rule.pinned)}
  >
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path d="M9 3h6l-.7 6.200 3.200 3.300V15h-11v-2.500l3.200-3.300z" />
      <path d="M12 15v6" />
    </svg>
  </button>
)

/** Klik pertama meminta konfirmasi, klik kedua menghapus. */
export function DeleteButton({ label, confirm, onDelete }: { label: string; confirm: string; onDelete: () => void }) {
  const [asking, setAsking] = useState(false)
  return (
    <button type="button" className={`text-btn${asking ? ' danger' : ''}`} onClick={() => (asking ? onDelete() : setAsking(true))} onBlur={() => setAsking(false)}>
      {asking ? confirm : label}
    </button>
  )
}

export const MissingHolidays = () => (
  <p className="small muted gap-top">Data libur baru ada untuk 2026 dan 2027. Libur di luar itu belum dikurangi.</p>
)
