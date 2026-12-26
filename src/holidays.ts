import { dayIndex } from './dates'

// Sumber: SKB 3 Menteri tentang Hari Libur Nasional dan Cuti Bersama
// 2026: https://www.setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2026
// 2027: https://setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2027
//
// Menambah tahun baru: isi daftarnya di dua objek ini, lalu ubah LAST_YEAR.
export const FIRST_YEAR = 2026
export const LAST_YEAR = 2027

const NATIONAL: Record<string, string> = {
  '2026-01-01': 'Tahun Baru 2026',
  '2026-01-16': 'Isra Mikraj',
  '2026-02-17': 'Tahun Baru Imlek 2577',
  '2026-03-19': 'Hari Suci Nyepi',
  '2026-03-21': 'Idulfitri 1447 H',
  '2026-03-22': 'Idulfitri 1447 H',
  '2026-04-03': 'Wafat Yesus Kristus',
  '2026-04-05': 'Paskah',
  '2026-05-01': 'Hari Buruh Internasional',
  '2026-05-14': 'Kenaikan Yesus Kristus',
  '2026-05-27': 'Iduladha 1447 H',
  '2026-05-31': 'Hari Raya Waisak',
  '2026-06-01': 'Hari Lahir Pancasila',
  '2026-06-16': 'Tahun Baru Islam 1448 H',
  '2026-08-17': 'Proklamasi Kemerdekaan',
  '2026-08-25': 'Maulid Nabi Muhammad',
  '2026-12-25': 'Natal',
  '2027-01-01': 'Tahun Baru 2027',
  '2027-01-05': 'Isra Mikraj',
  '2027-02-06': 'Tahun Baru Imlek 2578',
  '2027-03-08': 'Hari Suci Nyepi',
  '2027-03-10': 'Idulfitri 1448 H',
  '2027-03-11': 'Idulfitri 1448 H',
  '2027-03-26': 'Wafat Yesus Kristus',
  '2027-03-28': 'Paskah',
  '2027-05-01': 'Hari Buruh Internasional',
  '2027-05-06': 'Kenaikan Yesus Kristus',
  '2027-05-17': 'Iduladha 1448 H',
  '2027-05-20': 'Hari Raya Waisak',
  '2027-06-01': 'Hari Lahir Pancasila',
  '2027-06-06': 'Tahun Baru Islam 1449 H',
  '2027-08-15': 'Maulid Nabi Muhammad',
  '2027-08-17': 'Proklamasi Kemerdekaan',
  '2027-12-25': 'Natal',
  '2027-12-26': 'Isra Mikraj',
}

const JOINT_LEAVE: Record<string, string> = {
  '2026-02-16': 'Cuti bersama Imlek',
  '2026-03-18': 'Cuti bersama Nyepi',
  '2026-03-20': 'Cuti bersama Idulfitri',
  '2026-03-23': 'Cuti bersama Idulfitri',
  '2026-03-24': 'Cuti bersama Idulfitri',
  '2026-05-15': 'Cuti bersama Kenaikan Yesus Kristus',
  '2026-05-28': 'Cuti bersama Iduladha',
  '2026-12-24': 'Cuti bersama Natal',
  '2027-02-05': 'Cuti bersama Imlek',
  '2027-03-09': 'Cuti bersama Idulfitri',
  '2027-03-12': 'Cuti bersama Idulfitri',
  '2027-03-15': 'Cuti bersama Idulfitri',
  '2027-03-25': 'Cuti bersama Wafat Yesus Kristus',
  '2027-05-18': 'Cuti bersama Iduladha',
  '2027-05-19': 'Cuti bersama Waisak',
  '2027-12-24': 'Cuti bersama Natal',
}

const byDay = (list: Record<string, string>) =>
  new Map(Object.entries(list).map(([iso, name]) => [dayIndex(iso), name]))

export const nationalHolidays = byDay(NATIONAL)
export const jointLeave = byDay(JOINT_LEAVE)
