import { useMemo } from 'react'
import { shortDateYear } from '../dates'
import { MAX_MONTHS, breakdown, calendar, passedText, targetTitle, upcomingHolidays, type View } from '../countdown'
import { Bar, DeleteButton, MissingHolidays, PinButton, pad } from '../parts'
import { href } from '../router'

const WEEKDAYS = ['S', 'S', 'R', 'K', 'J', 'S', 'M']

type Props = { view: View; onTogglePin: (id: string) => void; onDelete: (id: string) => void }

export function Detail({ view, onTogglePin, onDelete }: Props) {
  const { rule, target } = view
  const rows = breakdown(view)
  // Kalender hanya berubah saat aturan, target, atau harinya berganti.
  const { months, cut, holidays, passed } = useMemo(
    () => ({ ...calendar(view), holidays: upcomingHolidays(view), passed: passedText(view) }),
    [rule, target, view.today],
  )

  return (
    <>
      <div className="detail-head">
        <div className="grow">
          <p className="muted">{targetTitle(target)}</p>
          <h1>{view.name}</h1>
          {rule.name && <p className="muted">{view.text}</p>}
        </div>
        <div className="detail-actions">
          <PinButton view={view} onToggle={onTogglePin} />
          <a className="text-btn" href={href.edit(rule.id)}>Edit</a>
          <DeleteButton label="Hapus" confirm="Yakin hapus?" onDelete={() => onDelete(rule.id)} />
        </div>
      </div>

      <div className="big" role="timer">
        <div className="big-days"><b>{view.d}</b> hari</div>
        <div className={`big-clock${view.running ? '' : ' muted'}`}>{pad(view.h)} jam {pad(view.m)} menit {pad(view.s)} detik</div>
        {!view.running && <p className="muted">{view.status}</p>}
      </div>

      <section aria-label="Progres">
        <Bar percent={view.percent} />
        <div className="ends">
          <span>{view.pastText} lewat, {view.percent}%</span>
          <span className="muted">total {view.totalText}</span>
        </div>
        <p className="small muted">
          Sejak {shortDateYear(view.start)}. <a href={href.target(target.id)}>Ubah tanggal mulai</a>
        </p>
      </section>

      <section className="block" aria-label="Kalender">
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
          <span><i className="cell past">1</i>Sudah lewat</span>
          <span><i className="cell left">1</i>Sisa</span>
          <span><i className="cell skip">1</i>Tidak dihitung</span>
          <span><i className="cell holiday">1</i>Libur</span>
        </div>
        {cut && <p className="small muted gap-top">Menampilkan {MAX_MONTHS} bulan pertama.</p>}
      </section>

      <section className="block" aria-label="Rincian">
        <h2>Rincian sisa waktu</h2>
        <dl className="parts">
          {rows.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}
        </dl>
        {holidays.length > 0 && (
          <details>
            <summary>Lihat {holidays.length} tanggal yang dikurangi</summary>
            <ul className="holidays">
              {holidays.map((h) => <li key={h.day}><span>{h.label}</span><span className="muted">{h.name}</span></li>)}
            </ul>
          </details>
        )}
        {view.missingHolidays && <MissingHolidays />}
      </section>
    </>
  )
}
