// Teks bersama: CSV, pemotongan aman, tautan WhatsApp, nama berkas. Murni.

// Emoji yang terpotong separuh membuat encodeURIComponent gagal, jadi separuhnya dibuang dulu.
export const utuh = (s) => String(s).replace(/[\uD800-\uDFFF]/gu, '');
// Potong per huruf penuh, tidak pernah membelah emoji.
export const potong = (s, n) => Array.from(String(s)).slice(0, n).join('');
export const rapikan = (s) => utuh(s).replace(/\s+/g, ' ').trim();
export const kunciNama = (s) => rapikan(s).toLocaleLowerCase('id');
// Tautan yang terlalu panjang dipotong browser atau WhatsApp tanpa pesan, jadi lebih baik tidak ditawarkan.
export const MUAT_WA = 6000;
export const linkWa = (teks) => `https://wa.me/?text=${encodeURIComponent(utuh(teks))}`;

// Teks yang bisa dibaca Excel sebagai rumus diberi kutip tunggal. Angka asli dibiarkan.
export function selCsv(v) {
  if (typeof v === 'number' || typeof v === 'bigint') return String(v);
  let s = String(v ?? '');
  if (/^\s*[=+\-@]|^[\t\r\n]/.test(s)) s = "'" + s;
  // Excel berbahasa Indonesia memisah kolom di titik koma, jadi awal potongannya ikut dijaga.
  s = s.replace(/[;\t\r\n](?=[\s"]*[=+\-@])/g, "$&'");
  return /[",;\r\n\t]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export const csv = (rows) => '\uFEFF' + rows.map((r) => r.map(selCsv).join(',')).join('\r\n') + '\r\n';

export const namaBerkas = (awal, hari, akhiran) => `kit-katering-${awal}-${hari}.${akhiran}`;
