import test from 'node:test';
import assert from 'node:assert/strict';
import { rekap, label, belanja, bacaTempel, petaKode, simpanKode, csvRekap, csvBelanja, tulisJumlah } from '../js/rekap.js';
import { acak, data } from './helpers.js';

const T = '2026-12-24';
const menu = (x = {}) => ({ id: 'm1', nama: 'Nasi ayam', lauk: [{ nama: 'Ayam', qty: 1 }], resep: [], ...x });
const porsi = (id, divisi, jumlah, x = {}) => ({ id, tanggal: T, divisi, menu: 'm1', jumlah, catatan: '', ...x });

test('ACUAN: dua divisi pesan 12 dan 8 = 20 label dan 20 porsi', () => {
  const d = data({ menu: [menu()], porsi: [porsi('a', 'Keuangan', 12), porsi('b', 'Gudang', 8)] });
  const l = label(d, T);
  assert.equal(rekap(d, T).total, 20);
  assert.equal(l.length, 20);
  assert.equal(l[0].kode, 'KEU-01/12');
  assert.equal(l[11].kode, 'KEU-12/12');
  assert.equal(l[12].kode, 'GUD-01/08');
  assert.equal(new Set(l.map((x) => x.kode)).size, 20);
});

test('kode divisi unik, tersimpan, dan tidak berubah saat baris dihapus', () => {
  const d = data({ menu: [menu()], porsi: [porsi('a', 'Keuangan', 1), porsi('b', 'Keuskupan', 1), porsi('c', 'keuangan ', 1), porsi('e', '🎂', 1)] });
  simpanKode(d);
  assert.deepEqual(d.kode.map((k) => k.kode), ['KEU', 'KEU2', 'DIV']);
  d.porsi = d.porsi.filter((r) => r.id !== 'a' && r.id !== 'c');
  assert.equal(petaKode(d).get('keuskupan'), 'KEU2');
});

test('total per menu, lauk, divisi, dan catatan terpisah', () => {
  const d = data({
    menu: [menu({ lauk: [{ nama: 'Ayam', qty: 1 }, { nama: 'Tempe', qty: 2 }] }), menu({ id: 'm2', nama: 'Snack', lauk: [{ nama: 'tempe', qty: 1 }] })],
    porsi: [porsi('a', 'A', 3, { catatan: 'tanpa sambal' }), porsi('b', 'A', 2, { menu: 'm2' })],
  });
  const r = rekap(d, T);
  assert.deepEqual(r.perMenu, [['Nasi ayam', 3], ['Snack', 2]]);
  assert.deepEqual(r.perLauk, [{ nama: 'Ayam', jumlah: 3 }, { nama: 'Tempe', jumlah: 8 }]);
  assert.equal(r.catatan.length, 1);
});

test('tempel banyak baris: galat per baris, tidak ada yang hilang', () => {
  const teks = 'Keuangan; nasi AYAM; 2; tanpa sambal; pedas\n\nGudang; Sate; 3\nGudang; Nasi ayam; 1.000\n;Nasi ayam;1\nrusak';
  const h = bacaTempel(teks, [menu()]);
  assert.equal(h.length, teks.split('\n').filter((l) => l.trim()).length);
  assert.deepEqual(h.map((x) => [x.no, Boolean(x.baris)]), [[1, true], [3, false], [4, false], [5, false], [6, false]]);
  assert.equal(h[0].baris.catatan, 'tanpa sambal; pedas');
  assert.match(h[1].galat, /Menu "Sate" belum ada/);
});

test('belanja: gabung kg dan gram, stok, kemasan ke atas, harga belum lengkap', () => {
  const d = data({
    menu: [
      menu({ resep: [{ bahan: 'Beras', takar: 100000, satuan: 'gram' }, { bahan: 'Telur', takar: 1000, satuan: 'butir' }] }),
      menu({ id: 'm2', nama: 'B', resep: [{ bahan: 'beras ', takar: 150, satuan: 'kg' }, { bahan: 'Telur', takar: 100, satuan: 'kg' }] }),
      menu({ id: 'm3', nama: 'Tanpa resep' }),
    ],
    porsi: [porsi('a', 'A', 10), porsi('b', 'A', 20, { menu: 'm2' }), porsi('c', 'A', 5, { menu: 'm3' })],
    bahan: [{ bahan: 'Beras', satuan: 'kg', stok: 500, isi: 5000, harga: 70000 }],
  });
  const h = belanja(d, T);
  const beras = h.baris.find((b) => b.bahan === 'Beras');
  assert.equal(tulisJumlah(beras.perlu, beras.jenis), '4 kg');
  assert.equal(beras.kemasan, 1n);
  assert.equal(beras.subtotal, 70000n);
  const telur = h.baris.filter((b) => b.bahan === 'Telur');
  assert.equal(telur.length, 2);
  assert.ok(telur.every((b) => b.bentrok) && !beras.bentrok);
  assert.deepEqual(h.tanpaResep, [['Tanpa resep', 5]]);
  assert.equal(h.lengkap, false);
  assert.match(csvBelanja(d, T), /BELUM TERHITUNG: Tanpa resep \(5 porsi\)/);
});

test('belanja: stok lebih besar dari kebutuhan = beli 0, cadangan persen dibulatkan ke atas', () => {
  const d = data({ menu: [menu({ resep: [{ bahan: 'Gula', takar: 1, satuan: 'gram' }] })], porsi: [porsi('a', 'A', 1)], persen: 10, bahan: [{ bahan: 'Gula', satuan: 'kg', stok: 1000, isi: null, harga: null }] });
  const [g] = belanja(d, T).baris;
  assert.equal(g.perlu, 2n); // 0,0011 gram dibulatkan ke atas
  assert.equal(g.beli, 0n);
  assert.equal(g.subtotal, 0n);
  assert.equal(belanja(d, T).lengkap, true);
});

test('CSV rekap menjaga rumus di divisi dan catatan', () => {
  const d = data({ menu: [menu()], porsi: [porsi('a', '=A1', 1, { catatan: 'x;=2' })] });
  assert.match(csvRekap(d, T), /'=A1/);
  assert.match(csvRekap(d, T), /x;'=2/);
});

// Pemeriksa lugu: pecahan BigInt penuh, tanpa fungsi dari mesin.
test('acak: kebutuhan, kemasan, dan total cocok dengan hitungan pecahan', () => {
  const FAKTOR = { kg: ['m', 1000n], gram: ['m', 1n], ons: ['m', 100n], liter: ['c', 1000n], ml: ['c', 1n], butir: ['butir', 1n], ikat: ['ikat', 1n] };
  for (let i = 0; i < 500; i += 1) {
    const r = acak(i + 7);
    const nama = ['Beras', 'Santan', 'Telur', 'Daun'];
    const menus = Array.from({ length: r.int(1, 4) }, (_, k) => menu({ id: `m${k}`, nama: `M${k}`, resep: Array.from({ length: r.int(0, 5) }, () => ({ bahan: r.pilih(nama), takar: r.int(1, r() < 0.1 ? 100000000 : 5000), satuan: r.pilih(Object.keys(FAKTOR)) })) }));
    const rows = Array.from({ length: r.int(1, 20) }, (_, k) => porsi(`r${k}`, 'A', r.int(1, 2000), { menu: r.pilih(menus).id }));
    const bahan = [];
    for (const n of nama) for (const s of ['kg', 'liter', 'butir', 'ikat']) {
      if (r() < 0.6) bahan.push({ bahan: n, satuan: s, stok: r() < 0.3 ? null : r.int(0, 20000), isi: r() < 0.3 ? null : r.int(1, 30000), harga: r() < 0.3 ? null : r.int(0, 999999999) });
    }
    const persen = r.int(0, 200);
    const d = data({ menu: menus, porsi: rows, bahan, persen });
    const h = belanja(d, T);

    const jumlah = new Map(); // "nama|jenis" -> seperseribu dasar
    for (const row of rows) {
      for (const x of menus.find((m) => m.id === row.menu).resep) {
        const [j, f] = FAKTOR[x.satuan];
        const k = `${x.bahan}|${j}`;
        jumlah.set(k, (jumlah.get(k) || 0n) + BigInt(x.takar) * f * BigInt(row.jumlah));
      }
    }
    assert.equal(h.baris.length, jumlah.size, `kasus ${i}`);
    let total = 0n;
    for (const b of h.baris) {
      const j = b.jenis === 'massa' ? 'm' : b.jenis === 'cair' ? 'c' : b.jenis.slice(2);
      const mentah = jumlah.get(`${b.bahan}|${j}`) * BigInt(100 + persen); // per seratus
      assert.ok(b.perlu * 100n >= mentah && (b.perlu - 1n) * 100n < mentah, `kasus ${i}: kebutuhan`);
      const atur = bahan.find((x) => x.bahan === b.bahan && FAKTOR[x.satuan][0] === j);
      const f = atur ? FAKTOR[atur.satuan][1] : 1n;
      const stok = BigInt(atur?.stok ?? 0) * f;
      const kurang = b.perlu > stok ? b.perlu - stok : 0n;
      if (atur?.isi) {
        const isi = BigInt(atur.isi) * f;
        assert.ok(b.kemasan * isi >= kurang && (b.kemasan === 0n || (b.kemasan - 1n) * isi < kurang), `kasus ${i}: kemasan`);
        assert.equal(b.beli, b.kemasan * isi);
      } else assert.equal(b.beli, kurang);
      const sub = kurang === 0n ? 0n : atur?.isi && atur.harga !== null ? b.kemasan * BigInt(atur.harga) : null;
      assert.equal(b.subtotal, sub, `kasus ${i}: harga`);
      total += sub ?? 0n;
    }
    assert.equal(h.total, total);
  }
});

test('200 baris dan 3000 label tetap cepat', () => {
  const d = data({ menu: [menu()], porsi: Array.from({ length: 200 }, (_, i) => porsi(`r${i}`, `Divisi ${i}`, 15)) });
  const t = Date.now();
  assert.equal(label(d, T).length, 3000);
  assert.ok(Date.now() - t < 1000);
});
