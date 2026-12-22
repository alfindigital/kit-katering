// Tanggal disimpan "YYYY-MM-DD", jam "HH:MM", menurut jam HP.
// Hitungan memakai menit sejak 1970 (waktu nyata), jadi lewat tengah malam dan ganti jam musim tetap benar.
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const dua = (n) => String(n).padStart(2, '0');

export function hariSah(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s) || s < '2000' || s > '2101') return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
export const jamSah = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
export const waktuSah = (s) => typeof s === 'string' && s.length === 16 && s[10] === 'T' && hariSah(s.slice(0, 10)) && jamSah(s.slice(11));

export function geserHari(hari, n) {
  const d = new Date(hari + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function keMenit(hari, jam) {
  const [y, m, d] = hari.split('-').map(Number);
  const [h, i] = jam.split(':').map(Number);
  return Math.round(new Date(y, m - 1, d, h, i).getTime() / 60000);
}
export function hariDari(menit) {
  const d = new Date(menit * 60000);
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`;
}
export function jamDari(menit) {
  const d = new Date(menit * 60000);
  return `${dua(d.getHours())}:${dua(d.getMinutes())}`;
}
export const waktuDari = (menit) => `${hariDari(menit)}T${jamDari(menit)}`;

export const tulisJam = (menit) => jamDari(menit).replace(':', '.');
export function tulisHari(hari) {
  if (!hariSah(hari)) return '';
  const [y, m, d] = hari.split('-').map(Number);
  return `${HARI[new Date(hari + 'T00:00:00Z').getUTCDay()]}, ${d} ${BULAN[m - 1]} ${y}`;
}
// Jam saja kalau masih hari acuan, selain itu ikut tanggalnya.
export const tulisWaktu = (menit, acuan) => (hariDari(menit) === acuan ? tulisJam(menit) : `${tulisHari(hariDari(menit)).slice(0, -5)} ${tulisJam(menit)}`);
