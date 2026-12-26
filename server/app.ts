import { createHash, randomBytes } from 'node:crypto'
import { parseData } from '../src/data.js'
import { checkPassword, hashPassword } from './password.js'

export type Query = (text: string, params?: unknown[]) => Promise<any[]>

const COOKIE = 'sesi'
const SESSION_DAYS = 90
const MAX_BYTES = 200_000

const sha = (text: string) => createHash('sha256').update(text).digest('hex')
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } })
const fail = (status: number, error: string) => json(status, { error })

const isLocal = (host: string) => /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)
const hostOf = (req: Request) => req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? new URL(req.url).host
const cookie = (req: Request, value: string, days: number) => ({
  'set-cookie': `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${days * 86400}${isLocal(hostOf(req)) ? '' : '; Secure'}`,
})
const tokenOf = (req: Request) => req.headers.get('cookie')?.match(/(?:^|;\s*)sesi=([\w-]+)/)?.[1]

function sameOrigin(req: Request) {
  try {
    return new URL(req.headers.get('origin') ?? '').host === hostOf(req)
  } catch {
    return false
  }
}

/** true kalau sudah terlalu sering mencoba dalam 15 menit terakhir. */
async function tooMany(query: Query, limits: [string, number][]) {
  await query(`delete from attempts where at < now() - interval '15 minutes'`)
  for (const [key, max] of limits) {
    const [{ n }] = await query('select count(*)::int as n from attempts where key = $1', [sha(key)])
    if (n >= max) return true
  }
  return false
}
const addAttempt = (query: Query, limits: [string, number][]) =>
  query('insert into attempts (key) select unnest($1::text[])', [limits.map(([key]) => sha(key))])

async function startSession(req: Request, query: Query, userId: unknown) {
  const token = randomBytes(32).toString('base64url')
  await query('delete from sessions where expires_at < now()')
  await query(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '${SESSION_DAYS} days')`, [sha(token), userId])
  return cookie(req, token, SESSION_DAYS)
}

const publicUser = (u: any) => ({ user: u.username, data: u.data, version: u.version })

export async function handle(req: Request, query: Query): Promise<Response> {
  const path = new URL(req.url).pathname.replace(/\/$/, '')
  const action = `${req.method} ${path}`
  if (req.method !== 'GET' && !sameOrigin(req)) return fail(403, 'Permintaan ditolak.')

  let body: any = {}
  if (req.method === 'POST' || req.method === 'PUT') {
    const raw = await req.text()
    if (raw.length > MAX_BYTES) return fail(413, 'Countdown-nya terlalu banyak untuk disimpan.')
    try {
      body = JSON.parse(raw) ?? {}
    } catch {
      return fail(400, 'Isi permintaan tidak terbaca.')
    }
  }

  if (action === 'POST /api/account' || action === 'POST /api/session') {
    const isNew = path === '/api/account'
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const ip = req.headers.get('x-real-ip') ?? 'lokal'
    const limits: [string, number][] = isNew ? [[`daftar ${ip}`, 10]] : [[`masuk ${ip}`, 30], [`masuk ${ip} ${username}`, 10], [`nama ${username}`, 50]]
    if (isNew) {
      if (!/^[a-z0-9._]{3,20}$/.test(username)) return fail(400, 'Username 3–20 karakter: huruf, angka, titik, atau garis bawah.')
      if (password.length < 8) return fail(400, 'Kata sandi minimal 8 karakter.')
    }
    if (password.length > 200) return fail(400, 'Kata sandi terlalu panjang.')
    if (await tooMany(query, limits)) return fail(429, 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.')

    if (isNew) {
      await addAttempt(query, limits)
      const [user] = await query('insert into users (username, password) values ($1, $2) on conflict (username) do nothing returning *', [username, await hashPassword(password)])
      if (!user) return fail(409, 'Username itu sudah dipakai. Coba yang lain.')
      return json(201, publicUser(user), await startSession(req, query, user.id))
    }
    const [user] = await query('select * from users where username = $1', [username])
    if (!user || !(await checkPassword(password, user.password))) {
      await addAttempt(query, limits)
      return fail(401, 'Username atau kata sandi salah.')
    }
    return json(200, publicUser(user), await startSession(req, query, user.id))
  }

  const token = tokenOf(req)
  if (action === 'DELETE /api/session') {
    if (token) await query('delete from sessions where token_hash = $1', [sha(token)])
    return json(200, {}, cookie(req, '', 0))
  }

  const [user] = token
    ? await query('select u.* from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()', [sha(token)])
    : []
  if (!user) return fail(401, 'Kamu belum masuk.')

  if (action === 'GET /api/session') return json(200, publicUser(user))
  if (action === 'DELETE /api/account') {
    await query('delete from users where id = $1', [user.id])
    return json(200, {}, cookie(req, '', 0))
  }
  if (action === 'PUT /api/data') {
    const data = parseData(JSON.stringify(body.data ?? null))
    if (!data || !Number.isInteger(body.version)) return fail(400, 'Data countdown tidak sah.')
    const [saved] = await query('update users set data = $1::jsonb, version = version + 1 where id = $2 and version = $3 returning version', [JSON.stringify(data), user.id, body.version])
    if (saved) return json(200, { version: saved.version })
    // Perangkat lain menyimpan lebih dulu: kirim isi terbaru supaya perubahan ini diterapkan di atasnya.
    const [fresh] = await query('select * from users where id = $1', [user.id])
    return fresh ? json(409, publicUser(fresh)) : fail(401, 'Kamu belum masuk.')
  }
  return fail(404, 'Tidak ditemukan.')
}
