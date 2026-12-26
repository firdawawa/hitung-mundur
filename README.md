# Hitung Mundur

https://hitung-mundur-nine.vercel.app

Web untuk menghitung mundur ke beberapa tanggal sekaligus. Tiap target bisa punya beberapa countdown dengan aturan sendiri: hari apa yang dihitung, lalu dikurangi libur nasional, cuti bersama, atau tanggal pribadi.

Data disimpan di browser (localStorage), jadi tidak perlu login atau database. Data tidak pindah otomatis ke perangkat lain.

## Menjalankan

Butuh Node.js 24 atau lebih baru.

```bash
npm install
npm run dev
```

- `npm test` menjalankan tes logika hitung.
- `npm run build` menghasilkan folder `dist` yang bisa diunggah ke hosting statis mana pun.

## Online

Repo ini tersambung ke Vercel. Setiap push ke `main` otomatis memperbarui web.

## Cara hitung

- Sisa waktu adalah jumlah waktu di hari yang dihitung, dari sekarang sampai jam target. Satu hari dihitung 24 jam.
- Di hari yang tidak dihitung, countdown berhenti dan jalan lagi di hari berikutnya yang dihitung.
- Progres dimulai pukul 00:00 di tanggal mulai target.
- Waktu mengikuti jam perangkat.

## Menambah data libur

Data libur ada di `src/holidays.ts` untuk 2026 dan 2027. Setelah SKB 3 Menteri tahun berikutnya terbit, tambahkan tanggalnya, ubah `LAST_YEAR`, lalu sesuaikan teks `MissingHolidays` di `src/parts.tsx`.
