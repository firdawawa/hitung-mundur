import { targetTitle } from '../countdown'
import type { Group } from '../App'
import { Bar, Leaf, Remaining } from '../parts'
import { href } from '../router'

const TargetSheet = ({ target, views, sample }: Group & { sample?: boolean }) => (
  <section className="sheet target" aria-label={targetTitle(target)}>
    <Leaf target={target} />
    <div className="target-rows">
      {views.map((v) => (
        <a className="home-row" key={v.rule.id} href={href.detail(v.rule.id)}>
          <span>
            <span className="row-name">{v.name}</span>
            <span className="small muted">{v.percent}% lewat</span>
          </span>
          <Remaining view={v} />
          <Bar percent={v.percent} />
        </a>
      ))}
      {!sample && <a className="text-btn add-row" href={href.add(target.id)}>+ Tambah countdown</a>}
    </div>
  </section>
)

export function Home({ groups, samples }: { groups: Group[]; samples: Group[] }) {
  const shown = groups
    .map((g) => ({ target: g.target, views: g.views.filter((v) => v.rule.pinned) }))
    .filter((g) => g.views.length)

  if (samples.length)
    return (
      <>
        <div className="intro">
          <h1>Hitung mundur dengan aturanmu sendiri</h1>
          <p className="muted">Satu tanggal bisa dihitung beberapa cara sekaligus, misalnya semua hari atau hari kerja saja.</p>
        </div>
        <p className="sample-note"><span className="tag">Contoh</span> <a href={href.add()}>Buat countdown pertamamu</a> untuk menggantinya.</p>
        {samples.map((g) => <TargetSheet key={g.target.id} {...g} sample />)}
      </>
    )

  if (!shown.length)
    return (
      <div className="sheet empty">
        <h1>{groups.length ? 'Belum ada countdown yang di-pin' : 'Belum ada countdown'}</h1>
        <p className="muted">{groups.length ? 'Pin countdown dari katalog supaya tampil di sini.' : 'Tentukan tanggal target dan aturan hitungnya.'}</p>
        {groups.length
          ? <a className="btn primary" href={href.list}>Buka katalog</a>
          : <a className="btn primary" href={href.add()}>Buat countdown</a>}
      </div>
    )

  return (
    <>
      <h1 className="sr-only">Semua hitung mundur</h1>
      {shown.map((g) => <TargetSheet key={g.target.id} {...g} />)}
    </>
  )
}
