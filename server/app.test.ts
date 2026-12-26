// @vitest-environment node
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { sampleData } from '../src/store'
import { handle } from './app'
import { SCHEMA } from './schema'

let pg: PGlite
beforeAll(async () => {
  pg = await PGlite.create()
  for (const s of SCHEMA) await pg.query(s)
})
beforeEach(() => pg.exec('truncate users, sessions, attempts cascade'))

const HOST = 'hitung.example'
async function call(method: string, path: string, body?: unknown, cookie = '', headers: Record<string, string> = {}) {
  const res = await handle(
    new Request(`https://${HOST}/api/${path}`, { method, headers: { host: HOST, origin: `https://${HOST}`, cookie, ...headers }, body: body === undefined ? undefined : JSON.stringify(body) }),
    async (text, params) => (await pg.query(text, params)).rows,
  )
  return { status: res.status, body: await res.json(), setCookie: res.headers.get('set-cookie') ?? '', cookie: (res.headers.get('set-cookie') ?? '').split(';')[0] }
}
const register = (username = 'budi', password = 'rahasia123') => call('POST', 'account', { username, password })
const data = sampleData('2026-12-27')

describe('akun', () => {
  it('daftar, keluar, masuk lagi, data tetap ada', async () => {
    const a = await register('  Budi ')
    expect(a.status).toBe(201)
    expect(a.body).toEqual({ user: 'budi', data: { targets: [], rules: [] }, version: 1 })
    expect(a.setCookie).toMatch(/HttpOnly; SameSite=Lax; Max-Age=7776000; Secure$/)
    expect((await call('PUT', 'data', { data, version: 1 }, a.cookie)).body).toEqual({ version: 2 })
    expect((await call('DELETE', 'session', undefined, a.cookie)).status).toBe(200)
    expect((await call('GET', 'session', undefined, a.cookie)).status).toBe(401)
    const b = await call('POST', 'session', { username: 'BUDI', password: 'rahasia123' })
    expect(b.body).toEqual({ user: 'budi', data, version: 2 })
  })
  it('kata sandi dan token tidak disimpan apa adanya', async () => {
    const a = await register()
    const dump = JSON.stringify([(await pg.query('select * from users')).rows, (await pg.query('select * from sessions')).rows])
    expect(dump).not.toContain('rahasia123')
    expect(dump).not.toContain(a.cookie.slice(5))
    expect(JSON.stringify(a.body)).not.toContain('password')
  })
  it('menolak username ganda, isian buruk, dan sandi salah', async () => {
    await register()
    expect((await register('BUDI')).status).toBe(409)
    expect((await register('a b')).status).toBe(400)
    expect((await register('ani', 'pendek')).status).toBe(400)
    expect((await call('POST', 'account', { username: { a: 1 }, password: null })).status).toBe(400)
    expect((await call('POST', 'session', { username: 'budi', password: 'salah1234' })).status).toBe(401)
    expect((await call('POST', 'session', { username: 'siapa', password: 'salah1234' })).status).toBe(401)
  })
  it('membatasi tebakan kata sandi', async () => {
    await register()
    for (let i = 0; i < 10; i++) await call('POST', 'session', { username: 'budi', password: `tebak${i}xx` })
    expect((await call('POST', 'session', { username: 'budi', password: 'rahasia123' })).status).toBe(429)
    expect((await call('POST', 'session', { username: 'budi', password: 'rahasia123' }, '', { 'x-real-ip': '9.9.9.9' })).status).toBe(200)
  }, 20_000)
  it('menolak permintaan dari situs lain', async () => {
    const a = await register()
    expect((await call('PUT', 'data', { data, version: 1 }, a.cookie, { origin: 'https://jahat.example' })).status).toBe(403)
    expect((await call('DELETE', 'account', undefined, a.cookie, { origin: 'null' })).status).toBe(403)
  })
  it('hapus akun menghapus data dan semua sesinya', async () => {
    const a = await register()
    const b = await call('POST', 'session', { username: 'budi', password: 'rahasia123' })
    expect((await call('DELETE', 'account', undefined, a.cookie)).status).toBe(200)
    expect((await call('GET', 'session', undefined, b.cookie)).status).toBe(401)
    expect((await pg.query('select * from users')).rows).toHaveLength(0)
  })
})

describe('data', () => {
  it('terpisah per akun', async () => {
    const a = await register('ani')
    const b = await register('budi')
    await call('PUT', 'data', { data, version: 1 }, a.cookie)
    expect((await call('GET', 'session', undefined, b.cookie)).body.data.targets).toEqual([])
  })
  it('perubahan dari versi lama tidak menimpa, isi terbaru dikirim balik', async () => {
    const a = await register()
    await call('PUT', 'data', { data, version: 1 }, a.cookie)
    const late = await call('PUT', 'data', { data: { targets: [], rules: [] }, version: 1 }, a.cookie)
    expect(late.status).toBe(409)
    expect(late.body).toEqual({ user: 'budi', data, version: 2 })
  })
  it('menolak yang belum masuk, tidak sah, atau terlalu besar', async () => {
    expect((await call('PUT', 'data', { data, version: 1 })).status).toBe(401)
    const a = await register()
    expect((await call('PUT', 'data', { data: { targets: [{ id: 'x' }], rules: [] }, version: 1 }, a.cookie)).status).toBe(400)
    expect((await call('PUT', 'data', { data: { ...data, isi: 'x'.repeat(200_000) }, version: 1 }, a.cookie)).status).toBe(413)
  })
})
