import { targetTitle } from '../countdown'
import type { Group } from '../App'
import { BigDate, PinButton, Remaining, targetHeading } from '../parts'
import { href } from '../router'

export function Catalog({ groups, onTogglePin }: { groups: Group[]; onTogglePin: (id: string, pinned: boolean) => void }) {
  if (!groups.length)
    return (
      <div className="sheet empty">
        <h1>Katalog masih kosong</h1>
        <p className="muted">Semua target dan countdown buatanmu akan terkumpul di sini.</p>
        <a className="btn primary" href={href.add()}>Buat countdown</a>
      </div>
    )
  return (
    <>
      <div className="page-head">
        <h1>Katalog</h1>
        <p className="muted">Yang di-pin tampil di Beranda.</p>
      </div>
      {groups.map(({ target, views }) => {
        const { title, sub } = targetHeading(target)
        return (
          <section className="sheet list" key={target.id} aria-label={targetTitle(target)}>
            <div className="list-head">
              <BigDate target={target} />
              <div className="grow">
                <h2>{title}</h2>
                <p className="muted">{sub}</p>
              </div>
              <div className="list-actions">
                <a className="text-btn" href={href.target(target.id)} aria-label={`Edit target ${title}`}>Edit target</a>
                <a className="text-btn" href={href.add(target.id)} aria-label={`+ Tambah countdown untuk ${title}`}>+ Tambah countdown</a>
              </div>
            </div>
            {!views.length && <p className="list-row muted">Belum ada countdown untuk target ini.</p>}
            {views.map((v) => (
              <article className="list-row" key={v.rule.id}>
                <a className="row-link" href={href.detail(v.rule.id)}>
                  <span className="row-name">{v.name}</span>
                  {v.rule.name && <span className="small muted">{v.text}</span>}
                </a>
                <Remaining view={v} />
                <PinButton view={v} onToggle={onTogglePin} />
              </article>
            ))}
          </section>
        )
      })}
    </>
  )
}
