import test from 'node:test';
import assert from 'node:assert/strict';
import { bacaUtuh, bacaRupiah, bacaTakaran, isiTakaran, tulisTakaran, MENDUA } from '../js/angka.js';
import { selCsv, utuh, potong, linkWa } from '../js/teks.js';
import { keMenit, hariDari, jamDari, hariSah, jamSah, geserHari, waktuSah } from '../js/tanggal.js';

test('isian yang salah jadi null, tidak pernah 0', () => {
  for (const s of ['', ' ', 'abc', '1,5', '1.500', '-1', '1e3', '12 kue', null, undefined]) assert.equal(bacaUtuh(s, 0, 9999), null, String(s));
  assert.equal(bacaUtuh('0', 0, 5), 0);
  assert.equal(bacaUtuh('6', 0, 5), null);
  for (const s of ['', 'dua ribu', '1,5', '-5', '1.50']) assert.equal(bacaRupiah(s), null, s);
  assert.equal(bacaRupiah('Rp 15.000'), 15000);
});

test('takaran: koma dan titik sama, 1.500 ditolak karena mendua', () => {
  assert.equal(bacaTakaran('0,15'), 150);
  assert.equal(bacaTakaran('0.15'), 150);
  assert.equal(bacaTakaran('1500'), 1500000);
  assert.equal(bacaTakaran('1,5'), 1500);
  assert.equal(bacaTakaran('1.500,5'), 1500500);
  assert.equal(bacaTakaran('0,125'), 125);
  for (const s of ['1.500', '1,500', '12.000', '150.000']) assert.equal(bacaTakaran(s), MENDUA, s);
  for (const s of ['', '-1', 'seperempat', '1/4', '0,1234', '1.2.3', '1e2', '100000000']) assert.equal(bacaTakaran(s), null, s);
});

test('takaran yang tersimpan bisa ditaruh di isian lalu terbaca sama', () => {
  for (const n of [0, 1, 125, 150, 1000, 1125, 1500, 12345, 1234567, 99999999, 100000000]) assert.equal(bacaTakaran(isiTakaran(n)), n, `${n} -> ${isiTakaran(n)}`);
  assert.equal(tulisTakaran(1500), '1,5');
  assert.equal(tulisTakaran(1234567000n), '1.234.567');
});

test('CSV: rumus dijaga di awal dan sesudah titik koma', () => {
  assert.equal(selCsv('=1+1'), "'=1+1");
  assert.equal(selCsv('@a'), "'@a");
  assert.equal(selCsv('  -2'), "'  -2");
  assert.equal(selCsv('ok;=HYPERLINK(1)'), '"ok;\'=HYPERLINK(1)"');
  assert.equal(selCsv('ok; +1'), '"ok;\' +1"');
  assert.equal(selCsv(-5), '-5');
  assert.equal(selCsv('a,"b"'), '"a,""b"""');
});

test('emoji terpotong tidak menjatuhkan tautan WhatsApp', () => {
  const rusak = 'kue 🎂'.slice(0, 5);
  assert.throws(() => encodeURIComponent(rusak));
  assert.doesNotThrow(() => linkWa(rusak));
  assert.equal(utuh(rusak), 'kue ');
  assert.equal(potong('kue 🎂x', 5), 'kue 🎂');
  assert.equal(linkWa('a b'), 'https://wa.me/?text=a%20b');
});

test('tanggal lokal, lewat tengah malam, dan isian tidak sah', () => {
  const m = keMenit('2026-12-31', '23:30') + 60;
  assert.equal(hariDari(m), '2027-01-01');
  assert.equal(jamDari(m), '00:30');
  assert.equal(geserHari('2027-01-01', -1), '2026-12-31');
  for (const s of ['2026-02-30', '26-01-01', '', '1999-01-01', null]) assert.equal(hariSah(s), false, String(s));
  for (const s of ['24:00', '7:00', '', '12:60']) assert.equal(jamSah(s), false, s);
  assert.equal(waktuSah('2026-12-24T08:00'), true);
  assert.equal(waktuSah('2026-12-24 08:00'), false);
});

test('ganti jam musim: lama panggang tetap waktu nyata', () => {
  // di New York 1 Nov 2026 jam 01.00-02.00 terjadi dua kali; di Jakarta tidak ada ganti jam
  const a = keMenit('2026-10-31', '23:00');
  const b = keMenit('2026-11-01', '03:00');
  assert.equal(b - a, process.env.TZ === 'America/New_York' ? 300 : 240);
  assert.equal(jamDari(a + (b - a)), '03:00');
});
