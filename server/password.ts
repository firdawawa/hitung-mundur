import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

const OPTIONS = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }

const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password.normalize('NFKC'), salt, 32, OPTIONS, (err, key) => (err ? reject(err) : resolve(key))))

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  return `${salt.toString('base64')}.${(await derive(password, salt)).toString('base64')}`
}

export async function checkPassword(password: string, stored: string) {
  const [salt, key] = stored.split('.').map((part) => Buffer.from(part, 'base64'))
  return timingSafeEqual(await derive(password, salt), key)
}
