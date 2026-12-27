import { useMemo, useState } from 'react'
import { shortDateYear } from '../dates'
import { MAX_MONTHS, breakdown, calendar, passedText, upcomingHolidays, type View } from '../countdown'
import { Bar, DeleteButton, MissingHolidays, PinButton, pad, targetHeading } from '../parts'
import { href } from '../router'

const WEEKDAYS = ['S', 'S', 'R', 'K', 'J', 'S', 'M']

/** Daftar panjang dipotong supaya tidak jauh lebih tinggi dari rincian di sebelahnya. */
const MAX_DATES = 6

type Props = { view: View; sample: boolean; onTogglePin: (id: string, pinned: boolean) => void; onDelete: (id: string) => void }

export function Detail({ view, sample, onTogglePin, onDelete }: Props) {
  const { rule, target } = view
  const { title, sub } = targetHeading(target)
  const rows = breakdown(view)
  // Kalender hanya berubah saat aturan, target, atau harinya berganti.
  const { months, cut, holidays, passed } = useMemo(
    () => ({ ...calendar(view), holidays: upcomingHolidays(view), passed: passedText(view) }),
    [rule, target, view.today],
  )

  const [showAll, setShowAll] = useState(false)
  const shownHolidays = showAll || holidays.length <= MAX_DATES + 1 ? holidays : holidays.slice(0, MAX_DATES)

  return (
    <>
      <section className="sheet" aria-label="Countdown">
        <div className="detail-head">
          <div className="grow">
            <h1 className="detail-target">{title} {sample && <span className="tag">Contoh</span>}</h1>
            <p className="muted">{sub}</p>
          </div>
          {!sample && <a className="text-btn" href={href.add(target.id)}>+ Tambah countdown</a>}
        </div>
        <div className="detail-rule">
          <div className="grow">
            <h2>{view.name}</h2>
            {rule.name && <p className="muted">{view.text}</p>}
          </div>
          {!sample && (
            <div className="detail-actions">
              <PinButton view={view} onToggle={onTogglePin} />
              <a className="btn" href={href.edit(rule.id)}>Edit</a>
              <DeleteButton label="Hapus" confirm="Yakin hapus?" onDelete={() => onDelete(rule.id)} />
            </div>
          )}
        </div>
        <div className="big" role="timer">
          <div className="big-days"><b>{view.d}</b>hari</div>
          <div className={`big-clock${view.running ? '' : ' muted'}`}>
            <div><b>{pad(view.h)}</b>jam</div>
            <div><b>{pad(view.m)}</b>menit</div>
            <div><b>{pad(view.s)}</b>detik</div>
          </div>
        </div>
        {!view.running && <p className="strong">{view.status}</p>}
      </section>

      <section className="sheet" aria-label="Progres">
        <h2>{view.percent}% sudah lewat</h2>
        <Bar percent={view.percent} />
        <div className="figures">
          <div><span className="key past">Sudah lewat</span><b>{view.pastText}</b></div>
          <div><span className="key">Sisa</span><b>{view.leftText}</b></div>
          <div><span>Total</span><b>{view.totalText}</b></div>
        </div>
        <p className="small muted">
          Dihitung sejak {shortDateYear(view.start)}. {!sample && <a href={href.target(target.id)}>Ubah tanggal mulai</a>}
        </p>
      </section>

      <section className="sheet" aria-label="Kalender">
        <h2>Kalender</h2>
        <p className="muted">{passed}</p>
        <div className="months">
          {months.map((m) => (
            <div key={m.key}>
              <h3>{m.name}</h3>
              <div className="month">
                {WEEKDAYS.map((d, i) => <div className="weekday" key={i} aria-hidden="true">{d}</div>)}
                {m.cells.map((c, i) => (
                  <div
                    key={c.day}
                    className={`cell ${c.kind}${c.today ? ' today' : ''}`}
                    title={c.title || undefined}
                    style={i === 0 ? { gridColumnStart: m.blanks + 1 } : undefined}
                  >
                    {c.date}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="legend small">
          <span><i className="cell past" />Sudah lewat</span>
          <span><i className="cell left" />Sisa</span>
          <span><i className="cell skip" />Tidak dihitung</span>
          <span><i className="cell holiday" />Libur</span>
        </div>
        {cut && <p className="small muted gap-top">Menampilkan {MAX_MONTHS} bulan pertama.</p>}
      </section>

      <section className="sheet" aria-label="Rincian">
        <div className="breakdown">
          <div>
            <h2>Rincian sisa waktu</h2>
            <dl className="parts">
              {rows.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}
            </dl>
          </div>
          {holidays.length > 0 && (
            <div>
              <h2>{holidays.length} tanggal yang dikurangi</h2>
              <ul className="holidays">
                {shownHolidays.map((h) => <li key={h.day}><span>{h.name}</span><span>{h.label}</span></li>)}
              </ul>
              {shownHolidays.length < holidays.length && (
                <button type="button" className="text-btn" onClick={() => setShowAll(true)}>Tampilkan {holidays.length - shownHolidays.length} tanggal lainnya</button>
              )}
            </div>
          )}
        </div>
        {view.missingHolidays && <MissingHolidays />}
      </section>
    </>
  )
}
