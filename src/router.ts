import { useEffect, useState } from 'react'

export type Route =
  | { page: 'home' }
  | { page: 'list' }
  | { page: 'new'; targetId: string }
  | { page: 'edit'; id: string }
  | { page: 'target'; id: string }
  | { page: 'detail'; id: string }
  | { page: 'account' }

export const href = {
  home: '#/',
  list: '#/katalog',
  account: '#/akun',
  add: (targetId = '') => (targetId ? `#/buat/${targetId}` : '#/buat'),
  edit: (id: string) => `#/edit/${id}`,
  target: (id: string) => `#/target/${id}`,
  detail: (id: string) => `#/countdown/${id}`,
}

function parse(hash: string): Route {
  const [page = '', id = ''] = hash.replace(/^#\/?/, '').split('/')
  if (page === 'katalog') return { page: 'list' }
  if (page === 'akun') return { page: 'account' }
  if (page === 'buat') return { page: 'new', targetId: id }
  if (page === 'edit' && id) return { page: 'edit', id }
  if (page === 'target' && id) return { page: 'target', id }
  if (page === 'countdown' && id) return { page: 'detail', id }
  return { page: 'home' }
}

let moves = 0

export function useRoute() {
  const [hash, setHash] = useState(location.hash)
  useEffect(() => {
    const update = () => {
      moves++
      setHash(location.hash)
      scrollTo(0, 0)
    }
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])
  return { route: parse(hash), hash }
}

/** Mengganti halaman form di riwayat, supaya tombol Kembali tidak membuka form lagi. */
export const replaceWith = (to: string) => location.replace(to)

/** Kembali ke halaman sebelumnya, atau ke katalog kalau form dibuka langsung dari tautan. */
export function goBack() {
  if (moves > 0) history.back()
  else replaceWith(href.list)
}
