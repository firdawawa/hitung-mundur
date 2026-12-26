import { targetTitle } from '../countdown'
import type { Group } from '../App'
import { Bar, Remaining, targetHeading } from '../parts'
import { href } from '../router'

export function Home({ groups, hasTargets }: { groups: Group[]; hasTargets: boolean }) {
  const shown = groups
    .map((g) => ({ target: g.target, views: g.views.filter((v) => v.rule.pinned) }))
    .filter((g) => g.views.length)

  return (
    <>
      <h1 className="sr-only">Semua hitung mundur</h1>
      {!shown.length && (
        <div className="empty">
          <h2>{hasTargets ? 'Belum ada countdown yang di-pin' : 'Belum ada countdown'}</h2>
          <p className="muted">{hasTargets ? 'Pin countdown dari katalog supaya tampil di sini.' : 'Tentukan tanggal target dan aturan hitungnya.'}</p>
          {hasTargets
            ? <a className="btn primary" href={href.list}>Buka katalog</a>
            : <a className="btn primary" href={href.add()}>Buat countdown</a>}
        </div>
      )}
      {shown.map(({ target, views }) => {
        const { title, sub } = targetHeading(target)
        return (
          <section className="group" key={target.id} aria-label={targetTitle(target)}>
            <div className="group-head">
              <h2>{title}</h2>
              <span className="muted">{sub}</span>
            </div>
            {views.map((v) => (
              <a className="row home-row" key={v.rule.id} href={href.detail(v.rule.id)}>
                <span className="row-name">{v.name}</span>
                <Remaining view={v} />
                <Bar percent={v.percent} />
              </a>
            ))}
          </section>
        )
      })}
    </>
  )
}
