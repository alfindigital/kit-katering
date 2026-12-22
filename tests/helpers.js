import { dataKosong } from '../js/skema.js';

// Acak yang bisa diulang.
export function acak(benih) {
  let s = benih >>> 0;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  r.pilih = (a) => a[r.int(0, a.length - 1)];
  return r;
}

export const data = (isi = {}) => ({ ...dataKosong(), ...isi });
export const produk = (x = {}) => ({ id: 'p1', nama: 'Bolu', isi: 12, loyang: 1, menit: 60, suhu: null, dingin: 0, kemas: 0, ...x });
export const pesan = (x = {}) => ({ id: 'o1', pemesan: 'A', produk: 'p1', jumlah: 12, tanggal: '2026-12-24', jam: '12:00', ...x });

export function kotakMemori(awal = {}) {
  const m = new Map(Object.entries(awal));
  const kotak = {
    penuh: false,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) { if (kotak.penuh) throw new Error('QuotaExceededError'); m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
    m,
  };
  return kotak;
}
