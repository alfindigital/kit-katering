// Membaca dan menulis angka. Isian yang tidak sah selalu jadi null, tidak pernah jadi 0.
export const MAKS_RUPIAH = 999999999;

const kelompok = (s) => String(s).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
export const rupiah = (n) => 'Rp ' + kelompok(n);
export const ribuan = (n) => kelompok(n);

// Bilangan bulat tanpa titik atau koma. "12" sah, "1.500", "1,5", "12a", "" tidak.
export function bacaUtuh(teks, lo, hi) {
  const s = String(teks ?? '').trim();
  if (!/^\d{1,12}$/.test(s)) return null;
  const n = Number(s);
  return n >= lo && n <= hi ? n : null;
}

// "15.000", "Rp 15000", "15000" -> 15000. Kosong atau tidak jelas -> null.
export function bacaRupiah(teks) {
  let s = String(teks ?? '').trim().replace(/^rp\.?\s*/i, '').replace(/,(00?|-)$/, '');
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n <= MAKS_RUPIAH ? n : null;
}

export const MAKS_TAKAR = 100000000; // seperseribu: 100.000 satuan
export const MENDUA = 'mendua';

// Takaran disimpan sebagai bilangan bulat seperseribu satuan.
// "0,15" dan "0.15" -> 150. "1.500" bisa 1500 atau 1,5, jadi dikembalikan MENDUA.
export function bacaTakaran(teks) {
  let s = String(teks ?? '').trim();
  if (/^[1-9]\d{0,2}[.,]\d{3}$/.test(s)) return MENDUA;
  if (/^[1-9]\d{0,2}(\.\d{3})+,\d{1,3}$/.test(s)) s = s.replace(/\./g, '');
  const m = /^(\d{1,9})(?:[.,](\d{1,3}))?$/.exec(s);
  if (!m) return null;
  const n = Number(m[1]) * 1000 + Number((m[2] || '').padEnd(3, '0'));
  return n <= MAKS_TAKAR ? n : null;
}

// Seperseribu (Number atau BigInt) ditulis dengan koma: 1500 -> "1,5".
export function tulisTakaran(milli) {
  const b = BigInt(milli);
  const bulat = kelompok(b / 1000n);
  const sisa = String(b % 1000n).padStart(3, '0').replace(/0+$/, '');
  return sisa ? `${bulat},${sisa}` : bulat;
}
// Untuk ditaruh kembali di kotak isian: tanpa titik ribuan, supaya terbaca ulang.
export function isiTakaran(milli) {
  const sisa = String(milli % 1000).padStart(3, '0').replace(/0+$/, '');
  if (!sisa) return String(Math.floor(milli / 1000));
  // "1,125" terbaca mendua, jadi diberi nol di depan supaya bisa disimpan ulang
  const s = `${Math.floor(milli / 1000)},${sisa}`;
  return bacaTakaran(s) === milli ? s : '0' + s;
}
