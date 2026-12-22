import test from 'node:test';
import assert from 'node:assert/strict';
import { susun, periksa, pecah, teksJadwal, HARI_MUNDUR } from '../js/oven.js';
import { keMenit, waktuDari, tulisHari, geserHari } from '../js/tanggal.js';
import { acak, data, produk, pesan } from './helpers.js';

const oven = (x = {}) => ({ daftar: [{ id: 'a', nama: 'Oven A' }], mulai: '07:00', selesai: '17:00', loyang: null, jeda: 0, ...x });
const kunci = (pesanan, mulai, x = {}) => ({ pesanan, ke: 1, oven: 'a', mulai: `2026-12-24T${mulai}`, kunci: true, gagal: '', ...x });
const dua = (mulaiKedua, jeda = 0) => data({
  oven: oven({ jeda }), produk: [produk()], pesanan: [pesan(), pesan({ id: 'o2', pemesan: 'B' })],
  jadwal: [kunci('o1', '08:00'), kunci('o2', mulaiKedua)],
});
const jenis = (h, j) => h.masalah.filter((m) => m.jenis === j);

test('ACUAN: 08.00-09.00 lalu mulai 08.45 di oven sama = benturan 15 menit', () => {
  const h = periksa(dua('08:45'), 0);
  assert.equal(jenis(h, 'benturan').length, 1);
  assert.match(jenis(h, 'benturan')[0].teks, /benturan 15 menit antara Bolu untuk A dan Bolu untuk B/);
});

test('ACUAN: selesai 09.00 dan mulai 09.00 bukan benturan (jeda 0)', () => {
  assert.equal(jenis(periksa(dua('09:00'), 0), 'benturan').length, 0);
  assert.match(jenis(periksa(dua('09:00', 10), 0), 'benturan')[0].teks, /jeda kurang 10 menit/);
});

test('pecah: jumlah panggangan, loyang panggangan terakhir', () => {
  const d = data({ produk: [produk({ isi: 12, loyang: 2 })], pesanan: [pesan({ jumlah: 61 })] });
  const { panggangan } = pecah(d);
  assert.deepEqual(panggangan.map((b) => [b.kue, b.loyang]), [[24, 2], [24, 2], [13, 2]]);
  assert.deepEqual(pecah({ ...d, pesanan: [pesan({ jumlah: 25 })] }).panggangan.map((b) => [b.kue, b.loyang]), [[24, 2], [1, 1]]);
});

test('susun mundur: selambat mungkin, lalu mundur ke hari sebelumnya', () => {
  const d = data({ oven: oven(), produk: [produk({ dingin: 30, kemas: 30 })], pesanan: [pesan({ jam: '10:00' })] });
  assert.equal(susun(d)[0].mulai, '2026-12-24T08:00');
  const pagi = data({ oven: oven(), produk: [produk({ dingin: 30 })], pesanan: [pesan({ jam: '08:00' })] });
  assert.equal(susun(pagi)[0].mulai, '2026-12-23T16:00');
});

test('jam kerja melewati tengah malam dan 24 jam', () => {
  const d = data({ oven: oven({ mulai: '22:00', selesai: '04:00' }), produk: [produk()], pesanan: [pesan({ jam: '00:30' })] });
  assert.equal(susun(d)[0].mulai, '2026-12-23T23:30');
  assert.equal(periksa({ ...d, jadwal: susun(d) }, 0).masalah.length, 0);
  const penuh = data({ oven: oven({ mulai: '00:00', selesai: '00:00' }), produk: [produk()], pesanan: [pesan({ jam: '00:20' })] });
  assert.equal(susun(penuh)[0].mulai, '2026-12-23T23:20');
});

test('loyang terpakai sampai selesai dingin, dan yang kurang disebut', () => {
  const d = data({
    oven: oven({ daftar: [{ id: 'a', nama: 'A' }, { id: 'b', nama: 'B' }], loyang: 3 }),
    produk: [produk({ loyang: 2, dingin: 30 })], pesanan: [pesan({ jumlah: 24 }), pesan({ id: 'o2', pemesan: 'B', jumlah: 24 })],
  });
  const j = susun(d);
  const mulai = j.map((x) => keMenit(x.mulai.slice(0, 10), x.mulai.slice(11))).sort();
  assert.equal(mulai[1] - mulai[0], 90, 'loyang baru bebas sesudah dingin');
  const paksa = periksa({ ...d, jadwal: [kunci('o1', '08:00'), kunci('o2', '08:30', { oven: 'b' })] }, 0);
  assert.match(jenis(paksa, 'loyang')[0].teks, /08\.30 sampai 09\.30: loyang kurang 1\./);
});

test('yang tidak muat ditandai dengan alasan, tidak dipaksakan', () => {
  const dasar = { oven: oven({ loyang: 1 }), pesanan: [pesan({ jumlah: 24 })] };
  const banyak = susun(data({ ...dasar, produk: [produk({ loyang: 2 })] }));
  assert.equal(banyak[0].mulai, '');
  assert.match(banyak[0].gagal, /butuh 2 loyang, kamu punya 1/);
  const lama = susun(data({ ...dasar, produk: [produk({ menit: 700 })] }));
  assert.match(lama[0].gagal, /lebih panjang dari jam kerja/);
  // oven penuh berhari-hari
  const penuh = susun(data({ oven: oven(), produk: [produk({ menit: 600 })], pesanan: Array.from({ length: 12 }, (_, i) => pesan({ id: `o${i}` })) }));
  const gagal = penuh.filter((x) => !x.mulai);
  assert.equal(gagal.length, 12 - (HARI_MUNDUR - 1)); // hari ke-7 mulai sebelum batas bawah
  assert.match(gagal[0].gagal, /dalam 7 hari/);
});

test('terkunci tidak digeser; tanda telat, di luar jam, sudah lewat', () => {
  const d = data({
    oven: oven(), produk: [produk({ dingin: 30, kemas: 30 })],
    pesanan: [pesan({ jam: '10:00' }), pesan({ id: 'o2', pemesan: 'B', jam: '10:00' })],
    jadwal: [kunci('o1', '18:30')],
  });
  const j = susun(d);
  assert.deepEqual(j.find((x) => x.pesanan === 'o1'), kunci('o1', '18:30'));
  const h = periksa({ ...d, jadwal: j }, keMenit('2026-12-25', '00:00'));
  assert.deepEqual([...new Set(h.masalah.map((m) => m.jenis))].sort(), ['jam', 'lewat', 'telat']);
  assert.match(jenis(h, 'telat')[0].teks, /terlambat 630 menit/);
  assert.match(teksJadwal(d, h, tulisHari), /PERIKSA/);
});

test('pesanan tanpa produk dilaporkan, bukan diabaikan', () => {
  const h = periksa(data({ pesanan: [pesan()] }), 0);
  assert.equal(h.lewat.length, 1);
});

// ---------- tes acak ----------
// Pemeriksa lugu, ditulis terpisah dari mesin: hitung menit sendiri, bandingkan semua pasangan.
const menit = (t) => { const [y, m, d, h, i] = t.split(/[-T:]/).map(Number); return new Date(y, m - 1, d, h, i).getTime() / 60000; };
const wajib = (d) => {
  const out = [];
  d.pesanan.forEach((o, urut) => {
    const p = d.produk.find((x) => x.id === o.produk);
    let sisa = o.jumlah;
    const isiPenuh = p.isi * p.loyang;
    for (let ke = 1; sisa > 0; ke += 1) {
      const kue = Math.min(sisa, isiPenuh);
      sisa -= kue;
      let loyang = 0;
      while (loyang * p.isi < kue) loyang += 1;
      out.push({ o, p, ke, urut, kue, loyang, batas: menit(`${o.tanggal}T${o.jam}`) - p.kemas - p.dingin });
    }
  });
  return out;
};
const dalamJam = (set, s, e) => {
  if (set.mulai === set.selesai) return true;
  const hari = waktuDari(s).slice(0, 10);
  return [geserHari(hari, -1), hari].some((h) => {
    const a = menit(`${h}T${set.mulai}`);
    const b = menit(`${set.selesai > set.mulai ? h : geserHari(h, 1)}T${set.selesai}`);
    return a <= s && e <= b;
  });
};
const sah = (set, ditaruh, b, ovenId, s) => {
  const e = s + b.p.menit;
  if (menit(waktuDari(s)) !== s) return false; // jam terulang saat ganti jam musim
  if (e > b.batas || !dalamJam(set, s, e)) return false;
  if (ditaruh.some((x) => x.oven === ovenId && !(e + set.jeda <= x.s || x.s + x.b.p.menit + set.jeda <= s))) return false;
  if (set.loyang === null) return true;
  const akhir = e + b.p.dingin;
  const titik = [s, ...ditaruh.map((x) => x.s).filter((t) => t > s && t < akhir)];
  return titik.every((t) => b.loyang + ditaruh.filter((x) => x.s <= t && t < x.s + x.b.p.menit + x.b.p.dingin).reduce((a, x) => a + x.b.loyang, 0) <= set.loyang);
};

function kasus(r, kecil) {
  const daftar = Array.from({ length: r.int(1, 3) }, (_, i) => ({ id: `v${i}`, nama: `V${i}` }));
  const set = { daftar, mulai: r.pilih(['00:00', '06:00', '08:00', '20:00']), selesai: r.pilih(['00:00', '12:00', '18:00', '03:00']), loyang: r() < 0.25 ? null : r.int(1, 8), jeda: r.pilih([0, 0, 5, 17]) };
  const prods = Array.from({ length: r.int(1, 4) }, (_, i) => produk({ id: `p${i}`, isi: r.int(1, 20), loyang: r.int(1, 3), menit: r.int(5, kecil ? 120 : 240), dingin: r.int(0, 90), kemas: r.int(0, 60) }));
  const hari = r.pilih(['2026-12-24', '2026-03-09', '2026-11-02']); // dua terakhir dekat ganti jam New York
  const pesanan = Array.from({ length: r.int(1, kecil ? 4 : 30) }, (_, i) => {
    const p = r.pilih(prods);
    return pesan({ id: `o${i}`, produk: p.id, jumlah: r.int(1, p.isi * p.loyang * (kecil ? 3 : 5)), tanggal: geserHari(hari, r.int(0, 2)), jam: `${String(r.int(0, 23)).padStart(2, '0')}:${String(r.int(0, 59)).padStart(2, '0')}` });
  });
  return data({ oven: set, produk: prods, pesanan });
}

test('acak: tidak ada benturan, tidak telat, loyang cukup, jumlah kue pas', () => {
  let ditaruhSemua = 0;
  for (let i = 0; i < 400; i += 1) {
    const d = kasus(acak(i + 1), false);
    const j = susun(d);
    const semua = wajib(d);
    assert.equal(j.length, semua.length, `kasus ${i}`);
    const ditaruh = [];
    for (const b of semua) {
      const x = j.find((y) => y.pesanan === b.o.id && y.ke === b.ke);
      assert.ok(x, `kasus ${i}: panggangan hilang`);
      if (!x.mulai) { assert.ok(x.gagal.length > 10, `kasus ${i}: gagal tanpa alasan`); continue; }
      const s = menit(x.mulai);
      assert.ok(sah(d.oven, ditaruh, b, x.oven, s), `kasus ${i}: ${b.o.id}#${b.ke} di ${x.mulai} melanggar`);
      ditaruh.push({ b, s, oven: x.oven });
    }
    ditaruhSemua += ditaruh.length;
    for (const o of d.pesanan) assert.equal(semua.filter((b) => b.o.id === o.id).reduce((a, b) => a + b.kue, 0), o.jumlah);
    assert.deepEqual(periksa({ ...d, jadwal: j }, 0).masalah, [], `kasus ${i}`);
  }
  assert.ok(ditaruhSemua > 1000, 'kasus acak harus benar-benar menaruh banyak panggangan');
});

test('acak kecil: hasil sama dengan pencarian lugu menit demi menit', () => {
  for (let i = 0; i < 60; i += 1) {
    const d = kasus(acak(5000 + i), true);
    const j = susun(d);
    const semua = wajib(d).sort((x, y) => y.batas - x.batas || y.p.menit - x.p.menit || x.urut - y.urut || y.ke - x.ke);
    const ditaruh = [];
    for (const b of semua) {
      let pilih = null;
      const bisa = d.oven.loyang === null || b.loyang <= d.oven.loyang;
      for (let s = b.batas - b.p.menit; bisa && !pilih && s >= b.batas - HARI_MUNDUR * 1440; s -= 1) {
        const o = d.oven.daftar.find((v) => sah(d.oven, ditaruh, b, v.id, s));
        if (o) pilih = { s, oven: o.id };
      }
      const x = j.find((y) => y.pesanan === b.o.id && y.ke === b.ke);
      assert.equal(x.mulai ? `${x.oven} ${menit(x.mulai)}` : '', pilih ? `${pilih.oven} ${pilih.s}` : '', `kasus ${i}: ${b.o.id}#${b.ke}`);
      if (pilih) ditaruh.push({ b, ...pilih });
    }
  }
});

test('300 pesanan tidak membeku', () => {
  const d = data({
    oven: oven({ daftar: Array.from({ length: 3 }, (_, i) => ({ id: `v${i}`, nama: `V${i}` })), loyang: 20 }),
    produk: [produk({ loyang: 2, menit: 25, dingin: 20 })],
    pesanan: Array.from({ length: 300 }, (_, i) => pesan({ id: `o${i}`, jumlah: 150, tanggal: geserHari('2026-12-24', i % 10) })),
  });
  const t = Date.now();
  const j = susun(d);
  periksa({ ...d, jadwal: j }, 0);
  assert.ok(Date.now() - t < 5000, `${Date.now() - t} ms`);
  assert.equal(j.length, 2000 - (2000 % 7)); // 7 panggangan per pesanan, dibatasi 2000
});

const gabung = (d) => ({ ...d, jadwal: susun(d) });

test('jam terkunci diberi tanda kalau pesanan atau produknya berubah sesudahnya', () => {
  const d = gabung(data({ produk: [produk({ menit: 30, dingin: 30, kemas: 10 })], pesanan: [pesan({ tanggal: '2027-01-10' })] }));
  const terkunci = { ...d, jadwal: d.jadwal.map((j) => ({ ...j, kunci: true })) };
  assert.deepEqual(periksa(terkunci, 0).masalah, []);
  const ubahan = [
    { ...terkunci, pesanan: [pesan({ tanggal: '2027-01-17' })] },
    { ...terkunci, pesanan: [pesan({ tanggal: '2027-01-10', jam: '13:00' })] },
    { ...terkunci, pesanan: [pesan({ tanggal: '2027-01-10', jumlah: 11 })] },
    { ...terkunci, produk: [produk({ menit: 30, dingin: 20, kemas: 10 })] },
  ];
  for (const u of ubahan) {
    assert.deepEqual(periksa(gabung(u), 0).masalah.map((m) => m.jenis), ['berubah']);
    // dibuka kuncinya: tidak boleh tampil sebagai jadwal yang sah
    const buka = periksa({ ...u, jadwal: u.jadwal.map((j) => ({ ...j, kunci: false })) }, 0);
    assert.deepEqual([buka.baris.length, buka.belum.length], [0, 1]);
  }
  // ganti nama saja bukan perubahan jadwal
  assert.deepEqual(periksa({ ...terkunci, pesanan: [pesan({ tanggal: '2027-01-10', pemesan: 'B' })] }, 0).masalah, []);
});

test('alasan TIDAK MUAT hilang begitu keadaannya berubah', () => {
  const d = gabung(data({ oven: oven({ loyang: 2 }), produk: [produk({ loyang: 4 })], pesanan: [pesan({ jumlah: 48 })] }));
  assert.equal(periksa(d, 0).gagal.length, 1);
  const longgar = periksa({ ...d, oven: oven({ loyang: 20 }) }, 0);
  assert.deepEqual([longgar.gagal.length, longgar.belum.length], [0, 1]);
  assert.doesNotMatch(teksJadwal({ ...d, oven: oven({ loyang: 20 }) }, longgar, String), /TIDAK MUAT/);
  assert.equal(periksa(gabung({ ...d, oven: oven({ loyang: 20 }) }), 0).baris.length, 1);
  // celah kosong karena pesanan lain dihapus
  const padat = gabung(data({ oven: oven(), produk: [produk({ menit: 600 })], pesanan: Array.from({ length: 12 }, (_, i) => pesan({ id: `o${i}` })) }));
  const h = periksa(padat, 0);
  assert.ok(h.gagal.length > 0);
  const hapus = h.baris[0].pesananId;
  const sisa = { ...padat, pesanan: padat.pesanan.filter((o) => o.id !== hapus), jadwal: padat.jadwal.filter((j) => j.pesanan !== hapus) };
  assert.equal(periksa(sisa, 0).gagal.length, 0);
  assert.equal(periksa(sisa, 0).belum.length, h.gagal.length);
});

test('teks yang disalin memuat alasan PERIKSA', () => {
  const d = data({ oven: oven(), produk: [produk()], pesanan: [pesan()], jadwal: [kunci('o1', '11:30')] });
  assert.match(teksJadwal(d, periksa(d, 0), String), /PERIKSA:\n- .*terlambat 30 menit/);
});

test('membuka kunci membuat alasan TIDAK MUAT lama tidak berlaku', () => {
  const d = gabung(data({ oven: oven({ mulai: '08:00', selesai: '09:00' }), produk: [produk()],
    pesanan: [pesan(), ...Array.from({ length: 7 }, (_, i) => pesan({ id: `x${i}`, jam: '09:00' }))], jadwal: [kunci('o1', '08:00')] }));
  const h = periksa(d, 0);
  assert.ok(h.gagal.length > 0);
  const buka = periksa({ ...d, jadwal: d.jadwal.map((j) => ({ ...j, kunci: false })) }, 0);
  assert.deepEqual([buka.gagal.length, buka.belum.length], [0, h.gagal.length]);
});
