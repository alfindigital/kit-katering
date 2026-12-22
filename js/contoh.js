// Isi contoh, semuanya karangan. Tanggal dihitung dari hari ini supaya tidak "sudah lewat".
import { dataKosong } from './skema.js';
import { geserHari } from './tanggal.js';
import { susun } from './oven.js';
import { simpanKode } from './rekap.js';

export function isiContoh(hariIni) {
  const besok = geserHari(hariIni, 1);
  const d = dataKosong();
  d.oven = { daftar: [{ id: 'oven-1', nama: 'Oven besar' }, { id: 'oven-2', nama: 'Oven kecil' }], mulai: '06:00', selesai: '18:00', loyang: 8, jeda: 5 };
  d.produk = [
    { id: 'p1', nama: 'Bolu kukus oven', isi: 12, loyang: 2, menit: 35, suhu: 170, dingin: 30, kemas: 20 },
    { id: 'p2', nama: 'Kue kering keju', isi: 40, loyang: 3, menit: 25, suhu: 150, dingin: 20, kemas: 30 },
    { id: 'p3', nama: 'Pai buah mini', isi: 16, loyang: 2, menit: 30, suhu: 180, dingin: 45, kemas: 15 },
  ];
  d.pesanan = [
    { id: 'o1', pemesan: 'Pesanan arisan', produk: 'p1', jumlah: 60, tanggal: besok, jam: '10:00' },
    { id: 'o2', pemesan: 'Pesanan kantor', produk: 'p2', jumlah: 300, tanggal: besok, jam: '13:00' },
    { id: 'o3', pemesan: 'Pesanan syukuran', produk: 'p3', jumlah: 48, tanggal: besok, jam: '15:30' },
  ];
  d.jadwal = susun(d);
  d.menu = [
    { id: 'm1', nama: 'Nasi ayam', lauk: [{ nama: 'Ayam goreng', qty: 1 }, { nama: 'Tempe orek', qty: 1 }, { nama: 'Sambal', qty: 1 }], resep: [{ bahan: 'Beras', takar: 100000, satuan: 'gram' }, { bahan: 'Ayam', takar: 150, satuan: 'kg' }, { bahan: 'Tempe', takar: 50000, satuan: 'gram' }, { bahan: 'Minyak goreng', takar: 20000, satuan: 'ml' }] },
    { id: 'm2', nama: 'Nasi telur', lauk: [{ nama: 'Telur balado', qty: 1 }, { nama: 'Tempe orek', qty: 1 }], resep: [{ bahan: 'Beras', takar: 100, satuan: 'kg' }, { bahan: 'Telur', takar: 1000, satuan: 'butir' }] },
    { id: 'm3', nama: 'Snack kotak', lauk: [{ nama: 'Risoles', qty: 2 }, { nama: 'Air mineral', qty: 1 }], resep: [] },
  ];
  d.porsi = [
    { id: 'r1', tanggal: besok, divisi: 'Keuangan', menu: 'm1', jumlah: 10, catatan: '' },
    { id: 'r2', tanggal: besok, divisi: 'Keuangan', menu: 'm1', jumlah: 2, catatan: 'tanpa sambal' },
    { id: 'r3', tanggal: besok, divisi: 'Gudang', menu: 'm2', jumlah: 8, catatan: '' },
    { id: 'r4', tanggal: besok, divisi: 'Pemasaran', menu: 'm3', jumlah: 6, catatan: '' },
  ];
  simpanKode(d);
  d.bahan = [
    { bahan: 'Beras', satuan: 'kg', stok: 500, isi: 5000, harga: 75000 },
    { bahan: 'Ayam', satuan: 'kg', stok: null, isi: 1000, harga: 40000 },
    { bahan: 'Telur', satuan: 'butir', stok: 3000, isi: 10000, harga: null },
  ];
  d.zona = [{ id: 'z1', nama: 'Zona Utara', menit: 30, ongkir: 8000 }, { id: 'z2', nama: 'Zona Tengah', menit: 15, ongkir: 5000 }, { id: 'z3', nama: 'Zona Timur', menit: 40, ongkir: 12000 }];
  d.kurir = { jumlah: 2, kapPesanan: 8, kapKotak: 40 };
  d.permintaan = [
    { id: 'a1', tanggal: besok, zona: 'z1', jam: '12:00', pesanan: 9, kotak: 24 },
    { id: 'a2', tanggal: besok, zona: 'z2', jam: '12:00', pesanan: 6, kotak: 10 },
    { id: 'a3', tanggal: besok, zona: 'z3', jam: '12:00', pesanan: 3, kotak: 5 },
    { id: 'a4', tanggal: besok, zona: 'z2', jam: '17:00', pesanan: 7, kotak: 12 },
  ];
  return d;
}
