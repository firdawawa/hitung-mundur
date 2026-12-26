import { useCallback, useEffect, useMemo, useState } from 'react'
import { DAY, isoOf, wallClock } from './dates'
import { sortTargets, viewOf, type Rule, type Target } from './countdown'
import { STORAGE_KEY, loadData, newId, parseData, saveData, type Data } from './store'
import { goBack, href, replaceWith, useRoute } from './router'
import { Home } from './pages/Home'
import { Catalog } from './pages/Catalog'
import { Detail } from './pages/Detail'
import { Editor } from './pages/Editor'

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

function useData() {
  const [data, setData] = useState<Data>(() => loadData(isoOf(Math.floor(wallClock(new Date()) / DAY))))
  const [saved, setSaved] = useState(true)
  useEffect(() => setSaved(saveData(data)), [data])
  useEffect(() => {
    // Tab lain mengubah data
    const sync = (e: StorageEvent) => {
      const next = e.key === STORAGE_KEY && e.newValue ? parseData(e.newValue) : null
      if (next) setData(next)
    }
    addEventListener('storage', sync)
    return () => removeEventListener('storage', sync)
  }, [])
  return { data, setData, saved }
}

export type Group = { target: Target; views: ReturnType<typeof viewOf>[] }

const TITLES = { home: 'Hitung Mundur', list: 'Katalog', new: 'Buat countdown', edit: 'Edit countdown', target: 'Edit target', detail: 'Detail' }

export function App() {
  const now = useNow()
  const { data, setData, saved } = useData()
  const { route, hash } = useRoute()
  const today = Math.floor(now / DAY)

  const groups: Group[] = sortTargets(data.targets, now).map((target) => ({
    target,
    views: data.rules.filter((r) => r.targetId === target.id).map((r) => viewOf(r, target, now)),
  }))
  const views = groups.flatMap((g) => g.views)

  const togglePin = useCallback(
    (id: string) => setData((d) => ({ ...d, rules: d.rules.map((r) => (r.id === id ? { ...r, pinned: !r.pinned } : r)) })),
    [setData],
  )
  const upsertTarget = (d: Data, t: Target): Data => ({
    ...d,
    targets: d.targets.some((x) => x.id === t.id) ? d.targets.map((x) => (x.id === t.id ? t : x)) : [...d.targets, t],
  })
  const saveTarget = (t: Target) => {
    setData((d) => upsertTarget(d, t))
    goBack()
  }
  /** `target` diisi hanya kalau targetnya baru. */
  const saveRule = (draft: Rule, target: Target | null) => {
    const t = target && { ...target, id: newId() }
    const rule = { ...draft, id: draft.id || newId(), targetId: t ? t.id : draft.targetId }
    setData((d) => {
      const next = t ? upsertTarget(d, t) : d
      return { ...next, rules: draft.id ? next.rules.map((r) => (r.id === rule.id ? rule : r)) : [...next.rules, rule] }
    })
    replaceWith(href.detail(rule.id))
  }
  const deleteRule = (id: string) => {
    replaceWith(href.list)
    setData((d) => ({ ...d, rules: d.rules.filter((r) => r.id !== id) }))
  }
  const deleteTarget = (id: string) => {
    replaceWith(href.list)
    setData((d) => ({ targets: d.targets.filter((t) => t.id !== id), rules: d.rules.filter((r) => r.targetId !== id) }))
  }

  const detail = route.page === 'detail' ? views.find((v) => v.rule.id === route.id) : undefined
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
  if (route.page === 'home') page = <Home groups={groups} hasTargets={data.targets.length > 0} />
  else if (route.page === 'list') page = <Catalog groups={groups} onTogglePin={togglePin} />
  else if (detail) page = <Detail key={detail.rule.id} view={detail} onTogglePin={togglePin} onDelete={deleteRule} />
  else if (editorProps)
    page = (
      <Editor
        key={hash}
        {...editorProps}
        targets={groups.map((g) => g.target)}
        now={now}
        today={today}
        onSaveRule={saveRule}
        onSaveTarget={saveTarget}
        onDeleteTarget={deleteTarget}
      />
    )
  else
    page = (
      <div className="empty">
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
            <a className="nav" href={href.home} aria-current={route.page === 'home' ? 'page' : undefined}>Beranda</a>
            <a className="nav" href={href.list} aria-current={route.page === 'list' ? 'page' : undefined}>Katalog</a>
            <a className="nav" href={href.add()} aria-current={route.page === 'new' ? 'page' : undefined}>Buat</a>
          </nav>
        </div>
      </header>
      <main className="wrap">
        {!saved && (
          <p className="notice" role="alert">
            Browser ini menolak menyimpan data. Perubahanmu akan hilang saat halaman ditutup.
          </p>
        )}
        {page}
      </main>
    </>
  )
}
