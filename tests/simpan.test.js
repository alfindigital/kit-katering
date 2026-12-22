import test from 'node:test';
import assert from 'node:assert/strict';
import { buatStore, bacaCadangan, PESAN_GAGAL, PESAN_BASI } from '../js/store.js';
import { bacaData, dataKosong } from '../js/skema.js';
import { isiContoh } from '../js/contoh.js';
import { periksa } from '../js/oven.js';
import { label } from '../js/rekap.js';
import { acak, data, produk, pesan, kotakMemori } from './helpers.js';

const K = 'k';
const buat = (kotak) => { const s = buatStore(() => kotak, K); s.muat(); return s; };
const isi = (kotak) => JSON.parse(kotak.getItem(K)).data;

test('simpan, muat ulang, cadangan, pulihkan', () => {
  const kotak = kotakMemori();
  const s = buat(kotak);
  s.tulis(isiContoh('2026-12-22'));
  const lagi = buat(kotak);
  assert.deepEqual(lagi.data, s.data);
  assert.equal(lagi.data.rusak.length, 0);
  const h = bacaCadangan('\uFEFF' + s.cadangan());
  assert.deepEqual(h.data, s.data);
  const baru = buat(kotakMemori());
  baru.pulihkan(h.data);
  assert.deepEqual(baru.data, s.data);
});

test('contoh: semua muat, tidak ada tanda masalah', () => {
  const d = isiContoh('2026-12-22');
  assert.deepEqual(bacaData(d).baru, []);
  const h = periksa(d, 0);
  assert.equal(h.gagal.length + h.belum.length + h.masalah.length, 0);
});

test('isian yang tidak lolos skema membatalkan seluruh perubahan', () => {
  const s = buat(kotakMemori());
  for (const rusak of [{ jumlah: 0 }, { jumlah: NaN }, { jumlah: '12' }, { jam: '' }, { tanggal: '2026-02-30' }, { pemesan: '  ' }]) {
    assert.throws(() => s.ubah((d) => { d.pesanan.push(pesan(rusak)); }), Error, JSON.stringify(rusak));
  }
  assert.equal(s.data.pesanan.length, 0);
  assert.equal(s.data.rusak.length, 0);
});

test('gagal simpan (penuh) terlihat dan memori tidak berubah', () => {
  const kotak = kotakMemori();
  const s = buat(kotak);
  s.ubah((d) => { d.produk.push(produk()); });
  const sebelum = kotak.getItem(K);
  kotak.penuh = true;
  assert.throws(() => s.ubah((d) => { d.pesanan.push(pesan()); }), { message: PESAN_GAGAL });
  assert.equal(s.data.pesanan.length, 0);
  assert.equal(kotak.getItem(K), sebelum);
  assert.throws(() => s.pulihkan(dataKosong()), { message: PESAN_GAGAL });
});

test('penyimpanan diblokir: muat melempar galat', () => {
  const s = buatStore(() => { throw new Error('SecurityError'); }, K);
  assert.throws(() => s.muat());
});

test('dua tab: tab lama tidak menimpa perubahan tab lain', () => {
  const kotak = kotakMemori();
  const a = buat(kotak);
  const b = buat(kotak);
  a.ubah((d) => { d.produk.push(produk()); });
  assert.throws(() => b.ubah((d) => { d.produk.push(produk({ id: 'p2' })); }), { message: PESAN_BASI });
  assert.throws(() => b.pulihkan(dataKosong()), { message: PESAN_BASI });
  assert.deepEqual(isi(kotak).produk.map((p) => p.id), ['p1']);
  b.muat();
  b.ubah((d) => { d.produk.push(produk({ id: 'p2' })); });
  assert.equal(isi(kotak).produk.length, 2);
});

test('data tidak terbaca: tidak ditimpa, isi mentah utuh, mulai baru menyalin dulu', () => {
  for (const mentah of ['{setengah', '[]', '{"app":"lain","versi":1,"data":{}}', '{"app":"kit-katering","versi":2,"data":{}}', '{"app":"kit-katering","versi":1,"data":null}']) {
    const kotak = kotakMemori({ [K]: mentah });
    const s = buat(kotak);
    assert.equal(s.rusakTotal, true, mentah);
    assert.throws(() => s.ubah(() => {}), /rusak/);
    assert.equal(kotak.getItem(K), mentah);
    assert.equal(s.raw, mentah);
    kotak.penuh = true;
    assert.throws(() => s.mulaiBaru());
    assert.equal(kotak.getItem(K), mentah);
    kotak.penuh = false;
    s.mulaiBaru();
    assert.ok([...kotak.m].some(([k, v]) => k.startsWith('k:rusak:') && v === mentah));
    assert.equal(s.rusakTotal, false);
  }
});

test('satu catatan rusak: dipisah utuh, sisanya jalan, cadangan tetap bisa dipulihkan', () => {
  const d = isiContoh('2026-12-22');
  d.pesanan.push({ id: 'x', pemesan: 'Rusak', jumlah: 'banyak' }, null, d.pesanan[0]);
  d.kurir = 'bukan objek';
  d.zona = { bukan: 'daftar' };
  const kotak = kotakMemori({ [K]: JSON.stringify({ app: 'kit-katering', versi: 1, data: d }) });
  const s = buat(kotak);
  assert.equal(s.rusakTotal, false);
  assert.equal(s.data.pesanan.length, 3);
  assert.equal(s.data.rusak.length, 5);
  // perubahan lain tetap bisa disimpan, yang rusak tidak hilang
  s.ubah((x) => { x.persen = 5; });
  assert.equal(isi(kotak).rusak.length, 5);
  assert.ok(JSON.stringify(isi(kotak).rusak).includes('banyak'));
  const h = bacaCadangan(s.cadangan());
  assert.equal(h.galat, undefined);
  assert.equal(h.rusak, 5);
  const baru = buat(kotakMemori());
  baru.pulihkan(h.data);
  assert.deepEqual(baru.data, s.data);
});

test('berkas cadangan asing ditolak', () => {
  for (const t of ['', 'x', '[]', '{}', 'null', '{"app":"kit-katering","versi":9,"data":{}}', '{"app":"kit-katering","versi":1,"data":[]}']) assert.ok(bacaCadangan(t).galat, t);
});

test('acak: cadangan aplikasi selalu pulih, apa pun yang dirusak', () => {
  const nilai = [null, 0, -1, 1.5, '', 'x', [], {}, true, '2026-13-01', 1e20, 'a'.repeat(5000), [null]];
  const dasar = JSON.stringify(isiContoh('2026-12-22'));
  for (let i = 0; i < 300; i += 1) {
    const r = acak(i + 99);
    const d = JSON.parse(dasar);
    for (let n = r.int(1, 4); n > 0; n -= 1) {
      let at = d;
      for (;;) {
        const k = r.pilih(Object.keys(at));
        if (k === undefined) break;
        if (at[k] && typeof at[k] === 'object' && Object.keys(at[k]).length && r() < 0.7) { at = at[k]; continue; }
        at[k] = r.pilih(nilai);
        break;
      }
    }
    const kotak = kotakMemori({ [K]: JSON.stringify({ app: 'kit-katering', versi: 1, data: d }) });
    const s = buat(kotak);
    assert.equal(s.rusakTotal, false, `kasus ${i}`);
    const h = bacaCadangan(s.cadangan());
    assert.equal(h.galat, undefined, `kasus ${i}`);
    assert.deepEqual(h.data, s.data, `kasus ${i}`);
  }
});

test('batas jumlah catatan ditegakkan saat menyimpan', () => {
  const s = buat(kotakMemori());
  assert.throws(() => s.ubah((d) => { d.pesanan = Array.from({ length: 301 }, (_, i) => pesan({ id: `o${i}` })); }), /Paling banyak 300/);
  s.ubah((d) => { d.pesanan = data().pesanan; });
});

test('cadangan dengan kode divisi kembar, oven kembar, atau porsi sehari berlebihan tidak dihitung diam-diam', () => {
  const p = (id, divisi, jumlah = 2, tanggal = '2026-12-24') => ({ id, tanggal, divisi, menu: 'm1', jumlah, catatan: '' });
  const menu = [{ id: 'm1', nama: 'Nasi', lauk: [], resep: [] }];
  const a = bacaData({ ...dataKosong(), menu, porsi: [p('1', 'Keuangan'), p('2', 'Gudang')], kode: [{ divisi: 'Keuangan', kode: 'A' }, { divisi: 'Gudang', kode: 'A' }] });
  assert.equal(a.baru.length, 1);
  const kode = label(a.data, '2026-12-24').map((x) => x.kode);
  assert.equal(new Set(kode).size, 4);
  const b = bacaData({ ...dataKosong(), oven: { ...dataKosong().oven, daftar: [{ id: 'x', nama: 'A' }, { id: 'x', nama: 'B' }] } });
  assert.deepEqual([b.baru.length, b.data.oven.daftar.length], [1, 1]);
  const c = bacaData({ ...dataKosong(), menu, porsi: [p('1', 'A', 2000), p('2', 'B', 1000), p('3', 'C', 1), p('4', 'C', 1, '2026-12-25')] });
  assert.deepEqual([c.baru.length, c.data.porsi.length, c.data.rusak.length], [1, 3, 1]);
});
