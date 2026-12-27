import { useState, type FormEvent } from 'react'
import { DeleteButton } from '../parts'
import { href, replaceWith } from '../router'

type Props = {
  user: string | null
  /** Buka langsung di "Belum punya" untuk yang sudah membuat countdown tanpa akun. */
  startNew: boolean
  expired: boolean
  /** Jumlah target di browser ini yang akan ikut pindah ke akun. */
  localTargets: number
  savedTargets: number
  onEnter: (isNew: boolean, username: string, password: string) => Promise<string>
  onLeave: (removeAccount: boolean) => Promise<string>
}

export function Account({ user, startNew, expired, localTargets, savedTargets, onEnter, onLeave }: Props) {
  const [isNew, setIsNew] = useState(startNew)
  const [username, setUsername] = useState(expired && user ? user : '')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (action: () => Promise<string>) => {
    setBusy(true)
    setError('')
    const message = await action()
    setBusy(false)
    setError(message)
    if (!message) replaceWith(href.home)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!username.trim() || !password) return setError('Isi username dan kata sandi dulu.')
    void run(() => onEnter(isNew, username, password))
  }

  if (user && !expired)
    return (
      <section className="sheet account" aria-label="Akun">
        <h1>{user}</h1>
        <p className="muted">
          {savedTargets ? `${savedTargets} target tersimpan di akun ini.` : 'Belum ada target di akun ini.'} Masuk dengan akun yang sama di perangkat lain untuk membukanya.
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button type="button" className="btn" disabled={busy} onClick={() => run(() => onLeave(false))}>Keluar</button>
          <DeleteButton label="Hapus akun" confirm="Yakin? Semua countdown ikut terhapus" onDelete={() => run(() => onLeave(true))} />
        </div>
      </section>
    )

  const mode = (value: boolean, label: string) => (
    <button type="button" className="btn chip" aria-pressed={isNew === value} onClick={() => { setIsNew(value); setError('') }}>{label}</button>
  )
  return (
    <form className="sheet account" onSubmit={submit} noValidate aria-label={isNew ? 'Daftar' : 'Masuk'}>
      <h1>{isNew ? 'Buat akun' : 'Masuk'}</h1>
      <p className="muted">
        {expired ? 'Sesimu sudah berakhir. Masuk lagi untuk menyimpan perubahan.' : 'Tanpa akun, countdown hilang setelah 24 jam. Dengan akun, countdown tersimpan dan bisa dibuka dari perangkat lain.'}
      </p>
      {!expired && <div className="chips" role="group" aria-label="Masuk atau daftar">{mode(false, 'Sudah punya akun')}{mode(true, 'Belum punya')}</div>}
      <label className="field">
        Username
        <input type="text" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={20} value={username} onChange={(e) => setUsername(e.target.value)} />
        {isNew && <span className="small muted">3–20 karakter: huruf, angka, titik, atau garis bawah.</span>}
      </label>
      <label className="field">
        Kata sandi
        <input type={show ? 'text' : 'password'} name="password" autoComplete={isNew ? 'new-password' : 'current-password'} maxLength={200} value={password} onChange={(e) => setPassword(e.target.value)} />
        {isNew && <span className="small muted">Minimal 8 karakter. Simpan baik-baik, karena belum bisa diatur ulang kalau lupa.</span>}
      </label>
      <label className="check">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
        Tampilkan kata sandi
      </label>
      {localTargets > 0 && <p className="small">{localTargets} target di browser ini akan ikut dipindahkan ke akunmu.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" className="btn primary" disabled={busy}>{busy ? 'Sebentar…' : isNew ? 'Buat akun' : 'Masuk'}</button>
    </form>
  )
}
