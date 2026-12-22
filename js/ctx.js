// Keadaan aplikasi: penyimpanan aktif (asli atau contoh), tanggal terpilih, tema.
import { buatStore } from './store.js';
import { isiContoh } from './contoh.js';
import { alertDialog } from './ui.js';
import { hariDari, geserHari, hariSah } from './tanggal.js';

export const KUNCI = 'kit-katering:v1';
export const KUNCI_CONTOH = 'kit-katering:contoh:v1';
export const MODE = 'kit-katering:mode';
export const TEMA = 'kit-katering:tema';
const TANGGAL = 'kit-katering:tanggal';

const kotak = () => window.localStorage;
const ambil = (box, k) => { try { return box().getItem(k); } catch { return null; } };
const taruh = (box, k, v) => { try { if (v) box().setItem(k, v); else box().removeItem(k); } catch { /* bukan data penting */ } };

export const hooks = { render() {} };
export const app = { store: null, contoh: false };

export function buka() {
  app.contoh = ambil(kotak, MODE) === 'contoh';
  app.store = buatStore(kotak, app.contoh ? KUNCI_CONTOH : KUNCI);
  app.store.muat();
}

export const hariIni = () => hariDari(Math.floor(Date.now() / 60000));

export function mulaiContoh() {
  const s = buatStore(kotak, KUNCI_CONTOH);
  s.muat();
  s.rusakTotal = false;
  s.tulis(isiContoh(hariIni()));
  try { kotak().setItem(MODE, 'contoh'); } catch { throw new Error('Mode contoh tidak bisa dinyalakan: penyimpanan penuh atau diblokir.'); }
  taruh(() => sessionStorage, TANGGAL, '');
  buka();
}
export function tutupContoh() {
  taruh(kotak, MODE, '');
  taruh(kotak, KUNCI_CONTOH, '');
  taruh(() => sessionStorage, TANGGAL, '');
  buka();
}

// Tanggal kerja untuk Dapur dan Antar: pilihan terakhir, atau tanggal terdekat yang ada isinya.
export function tanggalAktif(rows) {
  const pilih = ambil(() => sessionStorage, TANGGAL);
  if (hariSah(pilih)) return pilih;
  const kini = hariIni();
  return rows.map((r) => r.tanggal).filter((t) => t >= kini).sort()[0] || geserHari(kini, 1);
}
export const pilihTanggal = (v) => taruh(() => sessionStorage, TANGGAL, v);

// Jalankan satu aksi. Gagal selalu diberitahukan, tidak pernah diam.
export function aksi(fn) {
  try {
    fn();
    return true;
  } catch (err) {
    console.warn(err);
    alertDialog('Belum bisa', err.message);
    return false;
  }
}
// Simpan lalu gambar ulang.
export function ubah(fn) {
  app.store.ubah(fn);
  hooks.render();
}
export const idBaru = () => Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e9).toString(36);

export const tema = {
  get: () => ambil(kotak, TEMA) || '',
  set(v) { taruh(kotak, TEMA, v); this.apply(); },
  apply() {
    const v = this.get();
    if (v === 'terang' || v === 'gelap') document.documentElement.dataset.theme = v;
    else delete document.documentElement.dataset.theme;
  },
};
