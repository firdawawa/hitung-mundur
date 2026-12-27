# Hitung Mundur

https://hitung-mundur-nine.vercel.app

Web untuk menghitung mundur ke beberapa tanggal sekaligus. Tiap target bisa punya beberapa countdown dengan aturan sendiri: hari apa yang dihitung, lalu dikurangi libur nasional, cuti bersama, atau tanggal pribadi.

Bisa dipakai tanpa akun: countdown disimpan di browser selama 24 jam sejak perubahan terakhir. Dengan akun (username dan kata sandi), countdown disimpan di server dan bisa dibuka dari perangkat lain.

## Menjalankan

Butuh Node.js 24 atau lebih baru.

```bash
npm install
npm run dev
```

`npm run dev` memakai database lokal di folder `.data`, jadi tidak perlu menyiapkan apa pun.

- `npm test` menjalankan semua tes.
- `npm run build` memeriksa tipe dan membuat folder `dist`.

## Online

Repo ini tersambung ke Vercel. Setiap push ke `main` otomatis memperbarui web.

Akun butuh database Postgres (Neon) dengan alamat di `DATABASE_URL`. Tabelnya dibuat sekali dengan `npm run db:setup`, yang membaca `.env.local`.

## Akun

- `api/` berisi alamat server, isinya ada di `server/app.ts`.
- Kata sandi disimpan sebagai hash scrypt, sesi memakai cookie HttpOnly selama 90 hari.
- Kalau dua perangkat menyimpan bersamaan, perubahan yang belakangan diterapkan di atas isi terbaru.

## Cara hitung

- Sisa waktu adalah jumlah waktu di hari yang dihitung, dari sekarang sampai jam target. Satu hari dihitung 24 jam.
- Di hari yang tidak dihitung, countdown berhenti dan jalan lagi di hari berikutnya yang dihitung.
- Progres dimulai pukul 00:00 di tanggal mulai target.
- Waktu mengikuti jam perangkat.

## Menambah data libur

Data libur ada di `src/holidays.ts` untuk 2026 dan 2027. Setelah SKB 3 Menteri tahun berikutnya terbit, tambahkan tanggalnya, ubah `LAST_YEAR`, lalu sesuaikan teks `MissingHolidays` di `src/parts.tsx`.
