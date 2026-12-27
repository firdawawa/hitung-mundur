import { useCallback, useEffect, useMemo, useState } from 'react'
import { DAY, DAY_NAMES, isoOf, shortDate, split, wallClock, weekday } from './dates'
import { pad } from './parts'
import { sortTargets, viewOf, type Rule, type Target } from './countdown'
import type { Data } from './data'
import { newId, sampleData } from './store'
import { useStore } from './useStore'
import { goBack, href, replaceWith, useRoute } from './router'
import { Home } from './pages/Home'
import { Catalog } from './pages/Catalog'
import { Detail } from './pages/Detail'
import { Editor } from './pages/Editor'
import { Account } from './pages/Account'

function useNow() {
  const [now, setNow] = useState(() => wallClock(new Date()))
  useEffect(() => {
    let timer = 0
    const tick = () => {
      setNow(wallClock(new Date()))
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000))
    }
    tick()
    return () => clearTimeout(timer)
  }, [])
  return now
}

/** Contoh: "Senin 28 Des pukul 03.30" */
function dayAndTime(time: number) {
  const wall = wallClock(new Date(time))
  const day = Math.floor(wall / DAY)
  const { h, m } = split(wall - day * DAY)
  return `${DAY_NAMES[weekday(day)]} ${shortDate(day)} pukul ${pad(h)}.${pad(m)}`
}

export type Group = { target: Target; views: ReturnType<typeof viewOf>[] }

const TITLES = { home: 'Hitung Mundur', list: 'Katalog', new: 'Buat countdown', edit: 'Edit countdown', target: 'Edit target', detail: 'Detail', account: 'Akun' }

export function App() {
  const now = useNow()
  const store = useStore()
  const { data, user, change } = store
  const { route, hash } = useRoute()
  const today = Math.floor(now / DAY)

  const groupsOf = (d: Data): Group[] => sortTargets(d.targets, now).map((target) => ({
    target,
    views: d.rules.filter((r) => r.targetId === target.id).map((r) => viewOf(r, target, now)),
  }))
  const groups = groupsOf(data)
  const samples = user || store.loading || data.targets.length ? [] : groupsOf(sampleData(isoOf(today)))

  const togglePin = useCallback(
    (id: string, pinned: boolean) => change((d) => ({ ...d, rules: d.rules.map((r) => (r.id === id ? { ...r, pinned } : r)) })),
    [change],
  )
  const upsertTarget = (d: Data, t: Target): Data => ({
    ...d,
    targets: d.targets.some((x) => x.id === t.id) ? d.targets.map((x) => (x.id === t.id ? t : x)) : [...d.targets, t],
  })
  const saveTarget = (t: Target) => {
    change((d) => upsertTarget(d, t))
    goBack()
  }
  /** `target` diisi hanya kalau targetnya baru. */
  const saveRules = (drafts: Rule[], target: Target | null) => {
    const t = target && { ...target, id: newId() }
    const rules = drafts.map((r) => ({ ...r, id: r.id || newId(), targetId: t ? t.id : r.targetId }))
    change((d) => {
      const next = t ? upsertTarget(d, t) : d
      const old = next.rules.map((r) => rules.find((x) => x.id === r.id) ?? r)
      return { ...next, rules: [...old, ...rules.filter((_, i) => !drafts[i].id)] }
    })
    // Beberapa countdown sekaligus: buka halaman yang menampilkan semuanya.
    replaceWith(rules.length === 1 ? href.detail(rules[0].id) : rules.every((r) => r.pinned) ? href.home : href.list)
  }
  const deleteRule = (id: string) => {
    replaceWith(href.list)
    change((d) => ({ ...d, rules: d.rules.filter((r) => r.id !== id) }))
  }
  const deleteTarget = (id: string) => {
    replaceWith(href.list)
    change((d) => ({ targets: d.targets.filter((t) => t.id !== id), rules: d.rules.filter((r) => r.targetId !== id) }))
  }

  const findView = (list: Group[]) => list.flatMap((g) => g.views).find((v) => route.page === 'detail' && v.rule.id === route.id)
  const sample = findView(samples)
  const detail = findView(groups) ?? sample
  const title = detail ? detail.name : TITLES[route.page]
  useEffect(() => {
    document.title = title === TITLES.home ? title : `${title} | Hitung Mundur`
  }, [title])

  const editorProps = useMemo(() => {
    if (route.page === 'new') {
      const target = data.targets.find((t) => t.id === route.targetId)
      return { mode: 'rule' as const, rule: undefined, target }
    }
    if (route.page === 'edit') {
      const rule = data.rules.find((r) => r.id === route.id)
      return rule && { mode: 'rule' as const, rule, target: data.targets.find((t) => t.id === rule.targetId) }
    }
    if (route.page === 'target') {
      const target = data.targets.find((t) => t.id === route.id)
      return target && { mode: 'target' as const, rule: data.rules.find((r) => r.targetId === target.id), target }
    }
  }, [route.page, hash, data])

  let page
  if (route.page === 'account')
    page = (
      <Account
        key={`${user}${store.expired}`}
        user={user}
        startNew={store.expires > 0}
        expired={store.expired}
        localTargets={user ? 0 : data.targets.length}
        savedTargets={data.targets.length}
        onEnter={store.enter}
        onLeave={store.leave}
      />
    )
  else if (store.loading) page = store.problem ? null : <p className="muted" role="status">Memuat countdown-mu…</p>
  else if (route.page === 'home') page = <Home groups={groups} samples={samples} />
  else if (route.page === 'list') page = <Catalog groups={groups} onTogglePin={togglePin} />
  else if (detail) page = <Detail key={detail.rule.id} view={detail} sample={detail === sample} onTogglePin={togglePin} onDelete={deleteRule} />
  else if (editorProps)
    page = (
      <Editor
        key={hash}
        {...editorProps}
        targets={groups.map((g) => g.target)}
        now={now}
        today={today}
        onSaveRules={saveRules}
        onSaveTarget={saveTarget}
        onDeleteTarget={deleteTarget}
      />
    )
  else
    page = (
      <div className="sheet empty">
        <h1>Halaman ini tidak ditemukan</h1>
        <p className="muted">Countdown atau targetnya mungkin sudah dihapus.</p>
        <a className="btn primary" href={href.list}>Buka katalog</a>
      </div>
    )

  return (
    <>
      <header className="top">
        <div className="wrap top-row">
          <a className="brand" href={href.home}>Hitung Mundur</a>
          <nav aria-label="Menu utama">
            <a className="nav wide-only" href={href.home} aria-current={route.page === 'home' ? 'page' : undefined}>Beranda</a>
            <a className="nav" href={href.list} aria-current={route.page === 'list' ? 'page' : undefined}>Katalog</a>
            <a className="nav nav-user" href={href.account} aria-current={route.page === 'account' ? 'page' : undefined}>{user ?? 'Masuk'}</a>
            <a className="btn primary nav-add" href={href.add()}>Buat<span className="wide-only">&nbsp;countdown</span></a>
          </nav>
        </div>
      </header>
      <main className="wrap">
        {store.expired && route.page !== 'account' && (
          <p className="notice" role="alert">Sesimu sudah berakhir. <a href={href.account}>Masuk lagi</a> untuk menyimpan perubahan.</p>
        )}
        {store.problem === 'server' && (
          <p className="notice" role="alert">
            {store.loading ? 'Countdown-mu belum bisa dimuat.' : 'Perubahan terakhir belum tersimpan.'} <button type="button" onClick={store.retry}>Coba lagi</button>
          </p>
        )}
        {store.problem === 'browser' && (
          <p className="notice" role="alert">Browser ini menolak menyimpan data. Perubahanmu akan hilang saat halaman ditutup.</p>
        )}
        {store.expires > 0 && !['account', 'new', 'edit', 'target'].includes(route.page) && (
          <p className="guest-note">
            Tanpa akun, countdown ini hilang {dayAndTime(store.expires)}. <a href={href.account}>Buat akun</a> untuk menyimpannya.
          </p>
        )}
        {page}
      </main>
    </>
  )
}
