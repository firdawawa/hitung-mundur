import { useCallback, useEffect, useRef, useState } from 'react'
import { emptyData, mergeData, parseData, type Data } from './data'
import { STORAGE_KEY, loadData, saveData } from './store'

type Edit = (data: Data) => Data
type Account = { user: string; data: Data; version: number }
type State = {
  /** null = belum masuk, data hanya di browser ini. */
  user: string | null
  data: Data
  loading: boolean
  /** Sesi berakhir: isi tetap tampil, tapi harus masuk lagi untuk menyimpan. */
  expired: boolean
  problem: '' | 'browser' | 'server'
}

// Penanda bahwa browser ini pernah masuk, supaya pengunjung biasa tidak perlu memanggil server.
const FLAG = 'hitung-mundur:masuk'
const flagged = () => {
  try {
    return localStorage.getItem(FLAG) !== null
  } catch {
    return false
  }
}
const setFlag = (on: boolean) => {
  try {
    if (on) localStorage.setItem(FLAG, '1')
    else localStorage.removeItem(FLAG)
  } catch {
    // localStorage diblokir browser
  }
}

const OFFLINE = 'Tidak bisa terhubung ke server. Cek internetmu lalu coba lagi.'

async function api(method: string, path: string, body?: unknown): Promise<{ status: number; body: any }> {
  try {
    const res = await fetch(`/api/${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: { 'content-type': 'application/json' } })
    return { status: res.status, body: await res.json() }
  } catch {
    return { status: 0, body: { error: OFFLINE } }
  }
}

export function useStore() {
  const [state, setState] = useState<State>(() => ({ user: null, data: flagged() ? emptyData : loadData(), loading: flagged(), expired: false, problem: '' }))
  // Isi terakhir di server, dan perubahan yang belum sampai ke sana.
  const remote = useRef({ user: '', data: emptyData, version: 0, queue: [] as Edit[], busy: false })
  const patch = (p: Partial<State>) => setState((s) => ({ ...s, ...p }))

  const flush = useCallback(async () => {
    const r = remote.current
    if (r.busy || !r.user) return
    r.busy = true
    while (r.queue.length) {
      const count = r.queue.length
      const next = r.queue.reduce((d, edit) => edit(d), r.data)
      const { status, body } = await api('PUT', 'data', { data: next, version: r.version })
      if (status === 200) {
        r.data = next
        r.version = body.version
        r.queue.splice(0, count)
        patch({ problem: '' })
      } else if (status === 409) {
        // Perangkat lain menyimpan lebih dulu: terapkan perubahan ini di atas isi terbaru.
        r.data = body.data
        r.version = body.version
        patch({ data: r.queue.reduce((d, edit) => edit(d), r.data) })
      } else {
        patch(status === 401 ? { expired: true } : { problem: 'server' })
        break
      }
    }
    r.busy = false
  }, [])

  const adopt = useCallback((account: Account) => {
    const r = remote.current
    if (r.user !== account.user) r.queue = []
    Object.assign(r, account)
    // Countdown yang dibuat sebelum masuk ikut pindah ke akun.
    const guest = loadData()
    if (guest.targets.length) r.queue.push((d) => mergeData(d, guest))
    setFlag(true)
    setState({ user: account.user, data: r.queue.reduce((d, edit) => edit(d), r.data), loading: false, expired: false, problem: '' })
    void flush().then(() => {
      if (guest.targets.length && !r.queue.length) saveData(emptyData)
    })
  }, [flush])

  const refresh = useCallback(async () => {
    const r = remote.current
    const { status, body } = await api('GET', 'session')
    if (status === 200) {
      if (r.user !== body.user) adopt(body)
      else if (body.version > r.version && !r.queue.length) {
        r.data = body.data
        r.version = body.version
        patch({ data: r.data })
      }
    } else if (status === 401) {
      if (r.user) patch({ expired: true })
      else {
        setFlag(false)
        setState({ user: null, data: loadData(), loading: false, expired: false, problem: '' })
      }
    } else if (!r.user) patch({ problem: 'server' })
  }, [adopt])

  useEffect(() => {
    if (flagged()) void refresh()
    const resume = () => {
      if (document.visibilityState !== 'visible' || !flagged()) return
      void (remote.current.queue.length ? flush() : refresh())
    }
    const sync = (e: StorageEvent) => {
      // Tab lain masuk atau keluar akun
      if (e.key === FLAG) location.reload()
      const next = e.key === STORAGE_KEY && e.newValue && !remote.current.user ? parseData(e.newValue) : null
      if (next) patch({ data: next })
    }
    const leave = (e: BeforeUnloadEvent) => {
      if (remote.current.queue.length) e.preventDefault()
    }
    document.addEventListener('visibilitychange', resume)
    addEventListener('online', resume)
    addEventListener('storage', sync)
    addEventListener('beforeunload', leave)
    return () => {
      document.removeEventListener('visibilitychange', resume)
      removeEventListener('online', resume)
      removeEventListener('storage', sync)
      removeEventListener('beforeunload', leave)
    }
  }, [flush, refresh])

  const guestData = state.user === null && !state.loading ? state.data : null
  useEffect(() => {
    if (guestData) patch({ problem: saveData(guestData) ? '' : 'browser' })
  }, [guestData])

  const change = useCallback((edit: Edit) => {
    setState((s) => ({ ...s, data: edit(s.data) }))
    if (!remote.current.user) return
    remote.current.queue.push(edit)
    void flush()
  }, [flush])

  /** Mengembalikan pesan kesalahan, atau '' kalau berhasil. */
  const enter = async (isNew: boolean, username: string, password: string): Promise<string> => {
    const { status, body } = await api('POST', isNew ? 'account' : 'session', { username, password })
    if (status !== 200 && status !== 201) return body.error
    adopt(body)
    return ''
  }
  const leave = async (removeAccount: boolean): Promise<string> => {
    const r = remote.current
    if (!removeAccount) {
      await flush()
      if (r.queue.length) return 'Perubahan terakhir belum tersimpan. Coba lagi sebentar lagi.'
    }
    const { status, body } = await api('DELETE', removeAccount ? 'account' : 'session')
    if (status !== 200) return body.error
    Object.assign(r, { user: '', data: emptyData, version: 0, queue: [] })
    setFlag(false)
    setState({ user: null, data: loadData(), loading: false, expired: false, problem: '' })
    return ''
  }
  const retry = () => void (remote.current.user ? flush() : refresh())

  return { ...state, change, enter, leave, retry }
}
