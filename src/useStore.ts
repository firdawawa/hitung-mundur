import { useCallback, useEffect, useRef, useState } from 'react'
import { emptyData, mergeData, type Data } from './data'
import { GUEST_MS, STORAGE_KEY, loadGuest, noGuest, parseGuest, saveGuest } from './store'

type Edit = (data: Data) => Data
type Account = { user: string; data: Data; version: number }
type State = {
  /** null = belum masuk, data hanya di browser ini. */
  user: string | null
  data: Data
  /** Kapan countdown tanpa akun hilang. 0 kalau tidak ada atau sudah masuk. */
  expires: number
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
  const [state, setState] = useState<State>(() => ({ ...(flagged() ? noGuest : loadGuest()), user: null, loading: flagged(), expired: false, problem: '' }))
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
    const guest = loadGuest().data
    if (guest.targets.length) r.queue.push((d) => mergeData(d, guest))
    setFlag(true)
    setState({ user: account.user, expires: 0, data: r.queue.reduce((d, edit) => edit(d), r.data), loading: false, expired: false, problem: '' })
    void flush().then(() => {
      if (guest.targets.length && !r.queue.length) saveGuest(noGuest)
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
        setState({ ...loadGuest(), user: null, loading: false, expired: false, problem: '' })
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
      if (e.key !== STORAGE_KEY || remote.current.user) return
      const next = e.newValue ? parseGuest(e.newValue, Date.now()) : noGuest
      if (next) patch(next)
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

  const isGuest = state.user === null && !state.loading
  const { data, expires } = state
  useEffect(() => {
    if (isGuest) patch({ problem: saveGuest({ data, expires }) ? '' : 'browser' })
  }, [isGuest, data, expires])
  useEffect(() => {
    if (!isGuest || !expires) return
    // Diperiksa berkala karena timer panjang berhenti saat laptop tidur.
    const timer = setInterval(() => Date.now() >= expires && patch(noGuest), 1000)
    return () => clearInterval(timer)
  }, [isGuest, expires])

  const change = useCallback((edit: Edit) => {
    const until = Date.now() + GUEST_MS
    setState((s) => {
      const next = edit(s.data)
      return { ...s, data: next, expires: s.user === null && next.targets.length ? until : 0 }
    })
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
    setState({ ...loadGuest(), user: null, loading: false, expired: false, problem: '' })
    return ''
  }
  const retry = () => void (remote.current.user ? flush() : refresh())

  return { ...state, change, enter, leave, retry }
}
