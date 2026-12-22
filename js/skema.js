// Bentuk data. Isi penyimpanan dan berkas cadangan tidak dipercaya: tiap catatan diperiksa sendiri,
// yang rusak dipindah ke daftar "rusak" (isinya disimpan utuh), tidak dibuang dan tidak dihitung.
import { hariSah, jamSah, waktuSah } from './tanggal.js';
import { MAKS_RUPIAH, MAKS_TAKAR } from './angka.js';

export const BATAS = { oven: 10, produk: 200, pesanan: 300, jadwal: 2000, menu: 200, porsi: 2000, kode: 2000, bahan: 1000, zona: 100, permintaan: 2000, lauk: 20, resep: 40, barisHari: 300, porsiHari: 3000 };

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const gagal = (apa) => { throw new Error(apa); };
const teks = (max) => (v, l) => (typeof v === 'string' && v.length <= max ? v : gagal(`${l} paling panjang ${max} huruf.`));
const nama = (max) => (v, l) => (typeof v === 'string' && v.trim() && v.length <= max ? v : gagal(`${l} harus diisi, paling panjang ${max} huruf.`));
const int = (lo, hi) => (v, l) => (Number.isSafeInteger(v) && v >= lo && v <= hi ? v : gagal(`${l} harus angka ${lo} sampai ${hi}.`));
const kosong = (periksa) => (v, l) => (v === null ? null : periksa(v, l));
const id = (v, l) => (typeof v === 'string' && /^[a-z0-9-]{1,40}$/.test(v) ? v : gagal(`${l}: id tidak sah.`));
const idAtauKosong = (v, l) => (v === '' ? '' : id(v, l));
const tanggal = (v, l) => (hariSah(v) ? v : gagal(`${l} harus diisi dengan benar.`));
const jam = (v, l) => (jamSah(v) ? v : gagal(`${l} harus diisi dengan benar.`));
const bool = (v, l) => (typeof v === 'boolean' ? v : gagal(`${l} tidak sah.`));
const bentuk = (spec) => (v, l) => {
  if (!isObj(v)) gagal(`${l || 'Catatan'} tidak dikenali.`);
  const out = {};
  for (const [k, [label, periksa]] of Object.entries(spec)) out[k] = periksa(v[k], label);
  return out;
};
const daftar = (periksa, min, max) => (v, l) => (Array.isArray(v) && v.length >= min && v.length <= max ? v.map((x) => periksa(x, l)) : gagal(`${l} harus ${min} sampai ${max} baris.`));

const OVEN = bentuk({ id: ['Oven', id], nama: ['Nama oven', nama(30)] });
const SETELAN = bentuk({
  daftar: ['Daftar oven', daftar(OVEN, 1, BATAS.oven)], mulai: ['Jam mulai', jam], selesai: ['Jam selesai', jam],
  loyang: ['Jumlah loyang', kosong(int(1, 1000))], jeda: ['Jeda antar panggangan', int(0, 240)],
});
export const SETELAN_OVEN = (v, l) => {
  const x = SETELAN(v, l);
  return new Set(x.daftar.map((o) => o.id)).size === x.daftar.length ? x : gagal('Ada oven ganda.');
};
export const KURIR = bentuk({ jumlah: ['Jumlah kurir', kosong(int(1, 100))], kapPesanan: ['Kapasitas pesanan', kosong(int(1, 1000))], kapKotak: ['Kapasitas kotak', kosong(int(1, 100000))] });

// bagian -> pemeriksa satu catatan, dan kunci uniknya
export const BAGIAN = {
  produk: [bentuk({ id: ['Produk', id], nama: ['Nama produk', nama(40)], isi: ['Isi per loyang', int(1, 1000)], loyang: ['Loyang sekali panggang', int(1, 100)], menit: ['Menit oven', int(1, 1440)], suhu: ['Suhu', kosong(int(1, 500))], dingin: ['Menit dingin', int(0, 1440)], kemas: ['Menit kemas', int(0, 1440)] }), (x) => x.id],
  pesanan: [bentuk({ id: ['Pesanan', id], pemesan: ['Nama pemesan', nama(40)], produk: ['Produk', id], jumlah: ['Jumlah kue', int(1, 100000)], tanggal: ['Tanggal ambil', tanggal], jam: ['Jam ambil', jam] }), (x) => x.id],
  jadwal: [(v) => {
    const x = bentuk({ pesanan: ['Pesanan', id], ke: ['Urutan', int(1, 200)], oven: ['Oven', idAtauKosong], mulai: ['Waktu', (w, l) => (w === '' || waktuSah(w) ? w : gagal(`${l} harus diisi dengan benar.`))], kunci: ['Kunci', bool], gagal: ['Alasan', teks(300)], sidik: ['Sidik', (s, l) => (s === undefined ? '' : teks(20)(s, l))] })(v);
    if (x.kunci && (!x.mulai || !x.oven)) gagal('Jadwal terkunci harus punya oven dan jam.');
    return x;
  }, (x) => `${x.pesanan}#${x.ke}`],
  menu: [bentuk({
    id: ['Menu', id], nama: ['Nama menu', nama(40)],
    lauk: ['Lauk', daftar(bentuk({ nama: ['Nama lauk', nama(30)], qty: ['Jumlah lauk per kotak', int(1, 100)] }), 0, BATAS.lauk)],
    resep: ['Resep', daftar(bentuk({ bahan: ['Nama bahan', nama(40)], takar: ['Takaran', int(1, MAKS_TAKAR)], satuan: ['Satuan', nama(12)] }), 0, BATAS.resep)],
  }), (x) => x.id],
  porsi: [bentuk({ id: ['Baris', id], tanggal: ['Tanggal', tanggal], divisi: ['Divisi', nama(40)], menu: ['Menu', id], jumlah: ['Jumlah porsi', int(1, 2000)], catatan: ['Catatan', teks(80)] }), (x) => x.id],
  kode: [bentuk({ divisi: ['Divisi', nama(40)], kode: ['Kode', (v) => (typeof v === 'string' && /^[A-Z0-9]{1,6}$/.test(v) ? v : gagal('Kode harus 1 sampai 6 huruf atau angka.'))] }), (x) => x.divisi.trim().toLocaleLowerCase('id')],
  bahan: [bentuk({ bahan: ['Nama bahan', nama(40)], satuan: ['Satuan', nama(12)], stok: ['Stok', kosong(int(0, MAKS_TAKAR))], isi: ['Isi kemasan', kosong(int(1, MAKS_TAKAR))], harga: ['Harga per kemasan', kosong(int(0, MAKS_RUPIAH))] }), null],
  zona: [bentuk({ id: ['Zona', id], nama: ['Nama zona', nama(30)], menit: ['Menit perjalanan', int(0, 600)], ongkir: ['Ongkir', int(0, MAKS_RUPIAH)] }), (x) => x.id],
  permintaan: [bentuk({ id: ['Permintaan', id], tanggal: ['Tanggal', tanggal], zona: ['Zona', id], jam: ['Jam tiba', jam], pesanan: ['Jumlah pesanan', int(1, 10000)], kotak: ['Jumlah kotak', int(0, 100000)] }), (x) => x.id],
};

export const dataKosong = () => ({
  oven: { daftar: [{ id: 'oven-1', nama: 'Oven 1' }], mulai: '07:00', selesai: '17:00', loyang: null, jeda: 0 },
  produk: [], pesanan: [], jadwal: [], menu: [], porsi: [], kode: [], bahan: [], persen: 0,
  zona: [], kurir: { jumlah: null, kapPesanan: null, kapKotak: null }, permintaan: [], ambang: 5, rusak: [],
});

const TUNGGAL = { oven: SETELAN_OVEN, kurir: KURIR, persen: int(0, 200), ambang: int(2, 100) };

// Mengembalikan { data, baru }: baru = alasan tiap catatan yang baru dipindah ke data.rusak.
export function bacaData(raw) {
  if (!isObj(raw)) throw new Error('Isi data tidak dikenali.');
  const data = dataKosong();
  const baru = [];
  if (Array.isArray(raw.rusak)) data.rusak = raw.rusak.slice();
  else if (raw.rusak !== undefined) data.rusak = [{ bagian: 'rusak', isi: raw.rusak }];
  const buang = (bagian, isi, err) => { data.rusak.push({ bagian, isi }); baru.push(err.message); };
  for (const [k, periksa] of Object.entries(TUNGGAL)) {
    if (raw[k] === undefined) continue;
    try { data[k] = periksa(raw[k], k === 'persen' ? 'Cadangan persen' : k === 'ambang' ? 'Ambang rekap' : 'Pengaturan'); } catch (err) { buang(k, raw[k], err); }
  }
  for (const [bagian, [periksa, kunci]] of Object.entries(BAGIAN)) {
    if (raw[bagian] === undefined) continue;
    if (!Array.isArray(raw[bagian])) { buang(bagian, raw[bagian], new Error(`Bagian ${bagian} tidak dikenali.`)); continue; }
    const ada = new Set();
    const kodeAda = new Set();
    const hari = new Map(); // tanggal -> [baris, porsi]
    for (const isi of raw[bagian]) {
      try {
        const x = periksa(isi);
        const k = kunci?.(x);
        if (kunci && ada.has(k)) gagal(bagian === 'kode' ? 'Divisi ini sudah punya kode.' : 'Catatan ganda.');
        if (data[bagian].length >= BATAS[bagian]) gagal(`Paling banyak ${BATAS[bagian]} catatan di bagian ${bagian}.`);
        if (bagian === 'kode') {
          if (kodeAda.has(x.kode)) gagal(`Kode ${x.kode} dipakai dua divisi.`);
          kodeAda.add(x.kode);
        }
        if (bagian === 'porsi') {
          const [b, p] = hari.get(x.tanggal) || [0, 0];
          if (b >= BATAS.barisHari || p + x.jumlah > BATAS.porsiHari) gagal(`Terlalu banyak porsi pada ${x.tanggal}.`);
          hari.set(x.tanggal, [b + 1, p + x.jumlah]);
        }
        ada.add(k);
        data[bagian].push(x);
      } catch (err) { buang(bagian, isi, err); }
    }
  }
  return { data, baru };
}
