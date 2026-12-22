import test from 'node:test';
import assert from 'node:assert/strict';
import { hitungAntar, rekapAman, teksRekap } from '../js/antar.js';
import { acak, data } from './helpers.js';

const T = '2026-12-24';
const zona = (id, x = {}) => ({ id, nama: `Zona ${id}`, menit: 30, ongkir: 5000, ...x });
const minta = (id, z, pesanan, x = {}) => ({ id, tanggal: T, zona: z, jam: '12:00', pesanan, kotak: pesanan, ...x });
const kurir = (jumlah, kapPesanan = 8, kapKotak = null) => ({ jumlah, kapPesanan, kapKotak });

test('ACUAN: sembilan pesanan, kapasitas delapan = satu pesanan berlebih', () => {
  const [x] = hitungAntar(data({ zona: [zona('a')], kurir: kurir(2), permintaan: [minta('1', 'a', 9)] }), T).baris;
  assert.equal(x.lebih, 1);
  assert.equal(x.jalan, 2);
  assert.equal(x.ongkir, 45000);
});

test('baris sama digabung; kapasitas kotak menambah perjalanan', () => {
  const h = hitungAntar(data({ zona: [zona('a')], kurir: kurir(5, 8, 10), permintaan: [minta('1', 'a', 3, { kotak: 20 }), minta('2', 'a', 4, { kotak: 5 })] }), T);
  assert.equal(h.baris.length, 1);
  assert.deepEqual([h.baris[0].pesanan, h.baris[0].kotak, h.baris[0].jalan, h.baris[0].lebih, h.baris[0].lebihKotak], [7, 25, 3, 0, 15]);
});

test('peringatan kurir: jam sama, pulang-pergi tumpang tindih, dan lewat tengah malam', () => {
  const dasar = { zona: [zona('a'), zona('b')], kurir: kurir(1) };
  const sama = hitungAntar(data({ ...dasar, permintaan: [minta('1', 'a', 2), minta('2', 'b', 2)] }), T);
  assert.match(sama.peringatan[0].teks, /butuh 2 perjalanan sekaligus, kurirmu 1/);
  // 12.00 sibuk 11.30-12.30; 12.45 berangkat 12.15 sehingga tumpang tindih
  const geser = hitungAntar(data({ ...dasar, permintaan: [minta('1', 'a', 2), minta('2', 'b', 2, { jam: '12:45' })] }), T);
  assert.equal(geser.peringatan.length, 1);
  const pas = hitungAntar(data({ ...dasar, permintaan: [minta('1', 'a', 2), minta('2', 'b', 2, { jam: '13:00' })] }), T);
  assert.equal(pas.peringatan.length, 0);
  const malam = hitungAntar(data({ ...dasar, permintaan: [minta('1', 'a', 2, { tanggal: '2026-12-23', jam: '23:50' }), minta('2', 'b', 2, { jam: '00:10' })] }), T);
  assert.equal(malam.peringatan.length, 1);
});

test('kurir belum diisi: tidak ada angka perjalanan yang dikarang', () => {
  const [x] = hitungAntar(data({ zona: [zona('a')], permintaan: [minta('1', 'a', 9)] }), T).baris;
  assert.equal(x.jalan, null);
});

const baris = (...n) => n.map((pesanan, i) => ({ id: i, pesanan }));

test('rekap: kelompok kecil disembunyikan, satu kelompok tersembunyi tidak bisa dihitung balik', () => {
  const r = rekapAman(baris(3, 9, 12, 20), 5);
  assert.deepEqual(r.tampil.map((x) => x.pesanan), [12, 20]);
  assert.equal(r.adaSembunyi, true);
  assert.equal(rekapAman(baris(9, 12), 5).adaSembunyi, false);
  assert.deepEqual(rekapAman(baris(1), 5).tampil, []);
});

test('rekap: teks tidak memuat angka tersembunyi, total, atau ongkir', () => {
  const d = data({ zona: [zona('a'), zona('b'), zona('c')], kurir: kurir(3), permintaan: [minta('1', 'a', 17, { kotak: 17 }), minta('2', 'b', 3, { kotak: 77 }), minta('3', 'c', 23, { kotak: 23 })] });
  const h = hitungAntar(d, T);
  const t = teksRekap(h.baris, 5, T);
  assert.doesNotMatch(t, /Zona b|77|total|ongkir|Rp/i);
});

// Penebak paling pintar: tahu total, ambang, jumlah kelompok tersembunyi, dan yang tampil.
test('acak: tidak ada kelompok kecil yang bisa ditebak pasti', () => {
  for (let i = 0; i < 3000; i += 1) {
    const r = acak(i + 11);
    const ambang = r.int(2, 8);
    const semua = baris(...Array.from({ length: r.int(1, 7) }, () => r.int(1, 14)));
    const { tampil } = rekapAman(semua, ambang);
    const sembunyi = semua.filter((x) => !tampil.includes(x)).map((x) => x.pesanan);
    assert.ok(tampil.every((x) => x.pesanan >= ambang), 'yang tampil harus >= ambang');
    assert.ok(semua.filter((x) => x.pesanan < ambang).every((x) => !tampil.includes(x)));
    if (!sembunyi.length || !tampil.length) continue;
    const jumlah = sembunyi.reduce((a, b) => a + b, 0);
    const kecil = sembunyi.filter((n) => n < ambang).length;
    const atas = Math.min(...tampil.map((x) => x.pesanan));
    // cari semua susunan yang cocok; kelompok kecil pertama harus punya lebih dari satu kemungkinan
    const mungkin = new Set();
    const cari = (k, sisa, pertama) => {
      if (k === sembunyi.length) { if (sisa === 0) mungkin.add(pertama); return; }
      const [lo, hi] = k < kecil ? [1, ambang - 1] : [ambang, atas];
      for (let v = lo; v <= Math.min(hi, sisa); v += 1) cari(k + 1, sisa - v, k === 0 ? v : pertama);
    };
    cari(0, jumlah, 0);
    assert.ok(mungkin.size > 1, `kasus ${i}: ${semua.map((x) => x.pesanan)} ambang ${ambang}, tersembunyi ${sembunyi}`);
  }
});

// Penebak yang juga tahu cara kerja aplikasinya: kelompokkan semua kemungkinan yang menghasilkan tampilan dan total sama.
test('semua susunan kecil: angka kecil tidak pernah tinggal satu kemungkinan selama ada yang tampil', () => {
  for (let ambang = 3; ambang <= 5; ambang += 1) {
    for (let n = 2; n <= 4; n += 1) {
      const maks = ambang + 4;
      const lihat = new Map();
      for (let k = 0; k < maks ** n; k += 1) {
        const v = Array.from({ length: n }, (_, i) => (Math.floor(k / maks ** i) % maks) + 1);
        const { tampil } = rekapAman(baris(...v), ambang);
        const kunciLihat = `${v.reduce((a, b) => a + b, 0)}|${v.map((x, i) => (tampil.some((t) => t.id === i) ? x : '?'))}`;
        lihat.set(kunciLihat, [...(lihat.get(kunciLihat) || []), v]);
      }
      for (const [k, daftar] of lihat) {
        const tanda = k.split('|')[1].split(',');
        if (tanda.every((x) => x === '?')) continue;
        tanda.forEach((x, i) => {
          if (x !== '?') return;
          const isi = new Set(daftar.map((v) => v[i]));
          assert.ok(isi.size > 1 || [...isi][0] >= ambang, `ambang ${ambang}: ${k} hanya mungkin ${[...isi]}`);
        });
      }
    }
  }
});
