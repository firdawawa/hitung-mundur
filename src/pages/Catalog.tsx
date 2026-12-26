import { targetTitle } from '../countdown'
import type { Group } from '../App'
import { PinButton, Remaining, targetHeading } from '../parts'
import { href } from '../router'

export function Catalog({ groups, onTogglePin }: { groups: Group[]; onTogglePin: (id: string) => void }) {
  return (
    <>
      <h1>Katalog</h1>
      <p className="muted lead">{groups.length ? 'Yang di-pin tampil di Beranda.' : 'Belum ada target yang disimpan.'}</p>
      {groups.map(({ target, views }) => {
        const { title, sub } = targetHeading(target)
        return (
          <section className="group" key={target.id} aria-label={targetTitle(target)}>
            <div className="group-head">
              <h2>{title}</h2>
              <span className="muted">{sub}</span>
              <span className="group-actions">
                <a className="text-btn" href={href.target(target.id)} aria-label={`Edit target ${title}`}>Edit target</a>
                <a className="text-btn" href={href.add(target.id)} aria-label={`Tambah countdown untuk ${title}`}>Tambah</a>
              </span>
            </div>
            {!views.length && <p className="row muted">Belum ada countdown untuk target ini.</p>}
            {views.map((v) => (
              <article className="row list-row" key={v.rule.id}>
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
