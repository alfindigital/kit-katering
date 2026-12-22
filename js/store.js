// Satu kunci localStorage berversi. Menulis hanya kalau isi yang tersimpan masih sama dengan yang dibaca tab ini.
import { bacaData, dataKosong } from './skema.js';

export const APP = 'kit-katering';
export const VERSI_DATA = 1;
export const MAKS_CADANGAN = 20 * 1024 * 1024;

export const PESAN_GAGAL = 'GAGAL DISIMPAN. Penyimpanan browser penuh atau diblokir. Perubahan terakhir TIDAK masuk. Unduh cadangan, kosongkan ruang, lalu coba lagi.';
export const PESAN_BASI = 'BELUM disimpan: data sudah diubah di tab lain. Muat data terbaru, lalu ulangi perubahanmu.';
export class Ditolak extends Error {}

const bungkus = (data) => JSON.stringify({ app: APP, versi: VERSI_DATA, data });

function urai(teks) {
  const obj = JSON.parse(teks);
  if (obj?.app !== APP || obj.versi !== VERSI_DATA) throw new Error('bukan data aplikasi ini');
  return bacaData(obj.data).data;
}

// kotak: fungsi yang mengembalikan localStorage (aksesnya sendiri bisa melempar galat).
export function buatStore(kotak, kunci) {
  const s = {
    data: dataKosong(),
    raw: null,
    rusakTotal: false, // isi tersimpan tidak terbaca sama sekali
    muat() {
      s.raw = kotak().getItem(kunci);
      s.rusakTotal = false;
      try { s.data = s.raw === null ? dataKosong() : urai(s.raw); } catch { s.data = dataKosong(); s.rusakTotal = true; }
    },
    basi: () => kotak().getItem(kunci) !== s.raw,
    tulis(data) {
      if (s.basi()) throw new Ditolak(PESAN_BASI);
      const raw = bungkus(data);
      try { kotak().setItem(kunci, raw); } catch { throw new Ditolak(PESAN_GAGAL); }
      s.raw = raw;
      s.data = data;
    },
    // Semua perubahan lewat sini. Isian yang tidak lolos skema membatalkan seluruh perubahan.
    ubah(fn) {
      if (s.rusakTotal) throw new Ditolak('Data tersimpan rusak dan tidak akan ditimpa. Buka menu Data.');
      if (s.basi()) throw new Ditolak(PESAN_BASI);
      const draf = structuredClone(s.data);
      fn(draf);
      const { data, baru } = bacaData(draf);
      if (baru.length) throw new Ditolak(baru[0]);
      s.tulis(data);
    },
    cadangan: (dibuat = new Date()) => JSON.stringify({ app: APP, versi: VERSI_DATA, dibuat: dibuat.toISOString(), data: s.data }),
    pulihkan(data) {
      if (s.rusakTotal) s.sisihkan();
      s.tulis(data);
    },
    // Isi mentah yang rusak disalin ke kunci lain dulu. Kalau salinannya gagal, tidak ada yang diganti.
    sisihkan() {
      if (!s.rusakTotal) return;
      try { kotak().setItem(`${kunci}:rusak:${Date.now()}`, s.raw); } catch { throw new Ditolak('Salinan data rusak tidak bisa disimpan. Unduh isi mentahnya dulu.'); }
      s.rusakTotal = false;
    },
    mulaiBaru() {
      s.sisihkan();
      s.tulis(dataKosong());
    },
  };
  return s;
}

// Periksa berkas cadangan. { data, rusak } atau { galat }.
export function bacaCadangan(teks) {
  if (teks.length > MAKS_CADANGAN) return { galat: 'Berkas terlalu besar untuk cadangan Kit Katering.' };
  let obj;
  try { obj = JSON.parse(teks.replace(/^\uFEFF/, '')); } catch { return { galat: 'Berkas ini bukan JSON yang utuh.' }; }
  if (obj?.app !== APP || typeof obj.data !== 'object' || obj.data === null || Array.isArray(obj.data)) return { galat: 'Berkas ini bukan cadangan Kit Katering.' };
  if (obj.versi !== VERSI_DATA) return { galat: 'Versi cadangan ini belum dikenali.' };
  const { data } = bacaData(obj.data);
  return { data, rusak: data.rusak.length, dibuat: typeof obj.dibuat === 'string' ? obj.dibuat.slice(0, 10) : '' };
}
