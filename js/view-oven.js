// Jadwal Oven: pengaturan, produk, pesanan, susunan, garis waktu, cetak, salin.
import { h, svg, button, hint, actions, pageHead, section, fold, field, textInput, numInput, select, formDialog, toast, salin, printSheet, tombolWa } from './ui.js';
import { app, ubah, aksi, idBaru, hariIni } from './ctx.js';
import { susun, periksa, namaPanggangan, teksJadwal, jumlahPanggangan, HARI_MUNDUR, MAKS_PER_PESANAN } from './oven.js';
import { bacaUtuh } from './angka.js';
import { hariDari, tulisHari, tulisJam, tulisWaktu, jamDari, jamSah, hariSah, geserHari } from './tanggal.js';
import { rapikan } from './teks.js';
import { BATAS } from './skema.js';

// Isian angka: kosong atau salah ditolak dengan pesan, tidak pernah dianggap 0.
export function angkaDari(input, label, lo, hi, kosongBoleh = false) {
  if (!input.value.trim()) {
    if (kosongBoleh) return null;
    throw new Error(`${label} harus diisi.`);
  }
  const n = bacaUtuh(input.value, lo, hi);
  if (n === null) throw new Error(`${label}: tulis angka ${lo} sampai ${hi}, tanpa titik atau koma.`);
  return n;
}

function dialogOven() {
  const set = app.store.data.oven;
  const nama = h('textarea', { value: set.daftar.map((o) => o.nama).join('\n'), rows: '3' });
  const mulai = textInput(set.mulai, { type: 'time' });
  const selesai = textInput(set.selesai, { type: 'time' });
  const loyang = numInput(set.loyang);
  const jeda = numInput(set.jeda);
  formDialog('Oven dan jam kerja', [
    field('Nama oven, satu per baris', nama, `Paling banyak ${BATAS.oven} oven, nama paling panjang 30 huruf.`),
    h('div', { class: 'pair' }, field('Jam kerja mulai', mulai), field('Jam kerja selesai', selesai)),
    hint('Selesai lebih kecil dari mulai berarti lewat tengah malam. Mulai sama dengan selesai berarti 24 jam.'),
    field('Loyang yang kamu punya', loyang, 'Boleh kosong: loyang tidak dicek.'),
    field('Jeda antar panggangan (menit)', jeda),
  ], 'Simpan', () => {
    const baris = nama.value.split('\n').map(rapikan).filter(Boolean);
    if (!baris.length) throw new Error('Isi minimal satu nama oven.');
    if (!jamSah(mulai.value) || !jamSah(selesai.value)) throw new Error('Isi jam mulai dan jam selesai.');
    ubah((d) => {
      // Oven lama dicocokkan lewat nama, lalu lewat urutan, supaya jadwal tidak lepas saat ganti nama.
      const sisa = [...d.oven.daftar];
      const ambil = (i) => (i < 0 ? null : sisa.splice(i, 1)[0]);
      const cocok = baris.map((n) => ambil(sisa.findIndex((o) => o.nama === n)));
      const daftar = baris.map((n, i) => ({ id: (cocok[i] || sisa.shift())?.id || idBaru(), nama: n }));
      d.oven = { daftar, mulai: mulai.value, selesai: selesai.value, loyang: angkaDari(loyang, 'Loyang', 1, 1000, true), jeda: angkaDari(jeda, 'Jeda', 0, 240, true) ?? 0 };
    });
    toast('Pengaturan tersimpan.');
  });
}

function dialogProduk(p) {
  const f = {
    nama: textInput(p?.nama, { maxlength: '40' }), isi: numInput(p?.isi), loyang: numInput(p?.loyang ?? 1),
    menit: numInput(p?.menit), suhu: numInput(p?.suhu), dingin: numInput(p?.dingin), kemas: numInput(p?.kemas),
  };
  formDialog(p ? 'Ubah produk' : 'Produk baru', [
    field('Nama produk', f.nama),
    h('div', { class: 'pair' }, field('Isi per loyang', f.isi), field('Loyang sekali panggang', f.loyang)),
    h('div', { class: 'pair' }, field('Lama oven (menit)', f.menit), field('Suhu °C (boleh kosong)', f.suhu)),
    h('div', { class: 'pair' }, field('Lama dingin (menit)', f.dingin), field('Lama kemas (menit)', f.kemas)),
  ], 'Simpan', () => {
    const baru = {
      id: p?.id || idBaru(), nama: rapikan(f.nama.value), isi: angkaDari(f.isi, 'Isi per loyang', 1, 1000), loyang: angkaDari(f.loyang, 'Loyang sekali panggang', 1, 100),
      menit: angkaDari(f.menit, 'Lama oven', 1, 1440), suhu: angkaDari(f.suhu, 'Suhu', 1, 500, true), dingin: angkaDari(f.dingin, 'Lama dingin', 0, 1440), kemas: angkaDari(f.kemas, 'Lama kemas', 0, 1440),
    };
    if (!baru.nama) throw new Error('Nama produk harus diisi.');
    ubah((d) => {
      const i = d.produk.findIndex((x) => x.id === baru.id);
      if (i < 0) { if (d.produk.length >= BATAS.produk) throw new Error(`Paling banyak ${BATAS.produk} produk.`); d.produk.push(baru); }
      else d.produk[i] = baru;
    });
    toast('Produk tersimpan.');
  });
}

function dialogPesanan(o) {
  const produk = app.store.data.produk;
  const pemesan = textInput(o?.pemesan, { maxlength: '40' });
  const pilih = select(produk.some((p) => p.id === o?.produk) ? o.produk : produk[0].id, produk.map((p) => [p.id, p.nama]));
  const jumlah = numInput(o?.jumlah);
  const tanggal = textInput(o?.tanggal || geserHari(hariIni(), 1), { type: 'date', min: '2000-01-01', max: '2100-12-31' });
  const jam = textInput(o?.jam || '10:00', { type: 'time' });
  formDialog(o ? 'Ubah pesanan' : 'Pesanan baru', [
    field('Nama pemesan', pemesan), field('Produk', pilih), field('Jumlah kue', jumlah),
    h('div', { class: 'pair' }, field('Tanggal ambil', tanggal), field('Jam ambil', jam)),
  ], 'Simpan', () => {
    const baru = { id: o?.id || idBaru(), pemesan: rapikan(pemesan.value), produk: pilih.value, jumlah: angkaDari(jumlah, 'Jumlah kue', 1, 100000), tanggal: tanggal.value, jam: jam.value };
    if (!baru.pemesan) throw new Error('Nama pemesan harus diisi.');
    if (!hariSah(baru.tanggal) || !jamSah(baru.jam)) throw new Error('Isi tanggal dan jam ambil.');
    const p = produk.find((x) => x.id === baru.produk);
    const n = jumlahPanggangan(baru.jumlah, p);
    if (n > MAKS_PER_PESANAN) throw new Error(`Pesanan ini butuh ${n} panggangan, batasnya ${MAKS_PER_PESANAN}. Pecah jadi beberapa pesanan.`);
    ubah((d) => {
      const i = d.pesanan.findIndex((x) => x.id === baru.id);
      if (i < 0) { if (d.pesanan.length >= BATAS.pesanan) throw new Error(`Paling banyak ${BATAS.pesanan} pesanan. Hapus yang sudah selesai.`); d.pesanan.push(baru); return; }
      const lama = d.pesanan[i];
      d.pesanan[i] = baru;
      // Waktu atau isi berubah: susunan otomatis pesanan ini dibuang, yang terkunci dipertahankan.
      if (['produk', 'jumlah', 'tanggal', 'jam'].some((k) => lama[k] !== baru[k])) d.jadwal = d.jadwal.filter((j) => j.pesanan !== baru.id || (j.kunci && j.ke <= n));
    });
    toast('Pesanan tersimpan. Tekan Susun otomatis.');
  });
}

const hapus = (judul, isi, fn) => formDialog(judul, h('p', {}, isi), 'Hapus', () => { ubah(fn); toast('Dihapus.'); }, 'btn--danger');

function dialogJam(b, baris) {
  const set = app.store.data.oven;
  const tanggal = textInput(baris ? hariDari(baris.mulai) : hariDari(b.batas - b.produk.menit), { type: 'date', min: '2000-01-01', max: '2100-12-31' });
  const jam = textInput(jamDari(baris ? baris.mulai : b.batas - b.produk.menit), { type: 'time' });
  const oven = select(baris?.namaOven ? baris.oven : set.daftar[0].id, set.daftar.map((o) => [o.id, o.nama]));
  formDialog('Atur jam masuk oven', [
    h('p', {}, namaPanggangan(b)),
    field('Oven', oven), h('div', { class: 'pair' }, field('Tanggal', tanggal), field('Jam masuk', jam)),
    hint('Jam yang diatur sendiri akan terkunci. Susun otomatis tidak menggesernya.'),
  ], 'Simpan dan kunci', () => {
    if (!hariSah(tanggal.value) || !jamSah(jam.value)) throw new Error('Isi tanggal dan jam masuk.');
    setKunci(b, { pesanan: b.pesananId, ke: b.ke, oven: oven.value, mulai: `${tanggal.value}T${jam.value}`, kunci: true, gagal: '', sidik: b.sidik });
    toast('Jam dikunci.');
  });
}
function setKunci(b, baru) {
  ubah((d) => {
    const i = d.jadwal.findIndex((j) => j.pesanan === b.pesananId && j.ke === b.ke);
    if (i < 0) d.jadwal.push(baru);
    else d.jadwal[i] = baru;
  });
}

const susunSekarang = () => aksi(() => {
  ubah((d) => { d.jadwal = susun(d); });
  toast('Jadwal disusun.');
});

// Batang waktu satu hari. Memakai atribut SVG, bukan gaya sebaris.
function garisWaktu(hari, baris) {
  const awal = Math.floor(Math.min(...baris.map((r) => r.mulai)) / 60) * 60;
  const akhir = Math.ceil(Math.max(...baris.map((r) => r.keluar)) / 60) * 60;
  const lebar = Math.max(60, akhir - awal);
  const pct = (m) => `${((m - awal) / lebar) * 100}%`;
  const langkah = lebar <= 360 ? 60 : lebar <= 720 ? 120 : lebar <= 1440 ? 240 : 720;
  const tanda = [];
  for (let t = awal; t <= awal + lebar; t += langkah) tanda.push(t);
  return h('div', { class: 'garis' }, app.store.data.oven.daftar.map((o) => {
    const rs = baris.filter((r) => r.oven === o.id);
    return h('div', { class: 'garis__oven' }, h('p', { class: 'garis__nama' }, o.nama),
      svg('svg', { width: '100%', height: '48', role: 'img', 'aria-label': `${o.nama} ${tulisHari(hari)}: ${rs.map((r) => `nomor ${r.no}, ${tulisJam(r.mulai)} sampai ${tulisJam(r.keluar)}`).join('; ') || 'kosong'}` },
        svg('rect', { class: 'jalur', x: '0', y: '0', width: '100%', height: '30' }),
        tanda.map((t, i) => [
          svg('line', { class: 'kisi', x1: pct(t), x2: pct(t), y1: '0', y2: '34' }),
          svg('text', { class: 'jamtanda', x: pct(t), y: '46', 'text-anchor': i === 0 ? 'start' : t >= awal + lebar ? 'end' : 'middle' }, tulisJam(t)),
        ]),
        rs.map((r) => [
          svg('rect', { class: r.masalah.length ? 'blok blok--salah' : r.kunci ? 'blok blok--kunci' : 'blok', x: pct(r.mulai), y: '3', width: `${(r.produk.menit / lebar) * 100}%`, height: '24', rx: '3' }),
          svg('text', { class: 'bloknomor', x: pct(r.mulai + r.produk.menit / 2), y: '20', 'text-anchor': 'middle' }, String(r.no)),
        ])));
  }));
}

function kartu(r, hari) {
  const w = (m) => tulisWaktu(m, hari);
  return h('li', { class: r.masalah.length ? 'urut urut--salah' : 'urut' },
    h('p', { class: 'urut__judul' }, h('span', { class: 'urut__no' }, String(r.no)), h('strong', {}, `${tulisJam(r.mulai)} ${namaPanggangan(r)}`)),
    h('p', { class: 'hint' }, `${r.namaOven || 'Oven hilang'} · ${r.kue} kue · ${r.loyang} loyang${r.produk.suhu === null ? '' : ` · ${r.produk.suhu}°C`}${r.kunci ? ' · terkunci' : ''}`),
    h('dl', { class: 'tahap' }, [['Masuk oven', w(r.mulai)], ['Keluar oven', w(r.keluar)], ['Selesai dingin, siap kemas', w(r.dingin)], ['Kemas paling lambat', w(r.ambil - r.produk.kemas)], ['Diambil', w(r.ambil)]]
      .map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))),
    r.batas - r.keluar >= 1440 ? hint(`Selesai ${Math.floor((r.batas - r.keluar) / 1440)} hari lebih awal dari yang perlu. Pastikan kuenya tahan.`) : null,
    r.masalah.length ? h('ul', { class: 'salah' }, r.masalah.map((m) => h('li', {}, m))) : null,
    actions(
      button('Ubah jam', () => dialogJam(r, r), 'btn--small', { 'aria-label': `Ubah jam ${namaPanggangan(r)}` }),
      r.kunci ? button('Buka kunci', () => aksi(() => { setKunci(r, { pesanan: r.pesananId, ke: r.ke, oven: r.oven, mulai: hariDari(r.mulai) + 'T' + jamDari(r.mulai), kunci: false, gagal: '', sidik: r.sidikLama }); toast('Kunci dibuka.'); }), 'btn--small', { 'aria-label': `Buka kunci ${namaPanggangan(r)}` }) : null));
}

function lembar(hasil) {
  const hari = [...new Set(hasil.baris.map((r) => hariDari(r.mulai)))];
  return h('div', { class: 'kertas' },
    h('h1', {}, 'Jadwal oven'),
    hari.map((d) => h('table', { class: 'cetaktabel' }, h('caption', {}, tulisHari(d)),
      h('thead', {}, h('tr', {}, ['Masuk', 'Keluar', 'Oven', 'Kue dan pemesan', 'Dingin', 'Ambil', 'Cek'].map((x) => h('th', {}, x)))),
      h('tbody', {}, hasil.baris.filter((r) => hariDari(r.mulai) === d).map((r) => h('tr', {},
        h('td', {}, tulisJam(r.mulai)), h('td', {}, tulisWaktu(r.keluar, d)), h('td', {}, r.namaOven || '?'),
        h('td', {}, `${namaPanggangan(r)}. ${r.kue} kue, ${r.loyang} loyang${r.produk.suhu === null ? '' : `, ${r.produk.suhu}°C`}.${r.masalah.length ? ' PERIKSA.' : ''}`),
        h('td', {}, tulisWaktu(r.dingin, d)), h('td', {}, tulisWaktu(r.ambil, d)), h('td', { class: 'kotakcek' }, '')))))),
    hasil.masalah.length ? [h('h2', {}, 'Yang perlu diperiksa'), h('ul', {}, hasil.masalah.map((m) => h('li', {}, m.teks)))] : null,
    hasil.gagal.length ? [h('h2', {}, 'Tidak muat'), h('ul', {}, hasil.gagal.map((g) => h('li', {}, `${namaPanggangan(g)}. ${g.alasan}`)))] : null,
    hasil.belum.length ? h('p', {}, `${hasil.belum.length} panggangan belum disusun dan tidak ada di lembar ini.`) : null,
    hasil.lewat.length ? h('p', {}, `${hasil.lewat.length} pesanan tidak dihitung.`) : null);
}

function viewHasil(data) {
  const hasil = periksa(data, Math.floor(Date.now() / 60000));
  const perHari = new Map();
  for (const r of hasil.baris) {
    const d = hariDari(r.mulai);
    if (!perHari.has(d)) perHari.set(d, []);
    perHari.get(d).push(r);
    r.no = perHari.get(d).length;
  }
  const teks = () => teksJadwal(data, hasil, tulisHari);
  const tombolAtur = (b) => button('Atur sendiri', () => dialogJam(b, null), 'btn--small', { 'aria-label': `Atur sendiri ${namaPanggangan(b)}` });
  return section('Urutan kerja',
    actions(button('Susun otomatis', susunSekarang, 'btn--primary')),
    hint(`Susunan otomatis memakai cara sederhana: tiap kue ditaruh selambat mungkin, paling jauh ${HARI_MUNDUR} hari sebelumnya. Bukan yang paling hemat. Kalau ada yang tidak muat, belum tentu mustahil: coba atur sendiri.`),
    hasil.belum.length ? h('p', { class: 'note', role: 'status' }, `${hasil.belum.length} panggangan belum disusun. Tekan Susun otomatis.`) : null,
    hasil.gagal.length ? h('div', { class: 'problems-box' }, h('h3', {}, `TIDAK MUAT: ${hasil.gagal.length} panggangan`),
      h('ul', { class: 'gagal' }, hasil.gagal.map((g) => h('li', {}, h('p', {}, h('strong', {}, namaPanggangan(g)), ` ${g.kue} kue. ${g.alasan}`), tombolAtur(g))))) : null,
    hasil.lewat.length ? h('div', { class: 'problems-box' }, h('h3', {}, 'Tidak dihitung'), h('ul', {}, hasil.lewat.map((l) => h('li', {}, `${l.pesanan.pemesan}, ${l.pesanan.jumlah} kue. ${l.alasan}`)))) : null,
    hasil.masalah.length ? h('div', { class: 'problems-box' }, h('h3', {}, `${hasil.masalah.length} tanda masalah`), h('ul', {}, hasil.masalah.slice(0, 50).map((m) => h('li', {}, m.teks))),
      hasil.masalah.length > 50 ? hint(`${hasil.masalah.length - 50} lagi ada di kartu panggangan di bawah.`) : null)
      : hasil.baris.length && !hasil.gagal.length && !hasil.belum.length && !hasil.lewat.length ? h('p', { class: 'ok' }, 'Tidak ada benturan, telat, atau loyang kurang.') : null,
    [...perHari].map(([d, rs]) => h('div', { class: 'hari' }, h('h3', {}, tulisHari(d)), garisWaktu(d, rs), h('ol', { class: 'urutan' }, rs.map((r) => kartu(r, d))))),
    hasil.baris.length ? actions(
      button('Cetak A4', () => printSheet(lembar(hasil))),
      button('Salin teks', () => salin(teks())),
      tombolWa(teks())) : null);
}

export function viewOven() {
  const data = app.store.data;
  const set = data.oven;
  const produk = new Map(data.produk.map((p) => [p.id, p]));
  return [
    pageHead('Jadwal Oven'),
    h('p', { class: 'lead' }, 'Jam berapa tiap kue harus masuk oven supaya siap saat diambil?'),
    fold('oven-set', `Oven: ${set.daftar.map((o) => o.nama).join(', ')}`, !data.produk.length,
      h('p', {}, `Jam kerja ${set.mulai.replace(':', '.')} sampai ${set.selesai.replace(':', '.')}. Loyang: ${set.loyang ?? 'tidak dicek'}. Jeda: ${set.jeda} menit.`),
      actions(button('Ubah oven dan jam kerja', dialogOven))),
    fold('oven-produk', `Produk (${data.produk.length})`, !data.produk.length || !data.pesanan.length,
      data.produk.length ? h('ul', { class: 'daftar' }, data.produk.map((p) => h('li', {},
        h('div', {}, h('strong', {}, p.nama), h('p', { class: 'hint' }, `${p.isi} per loyang × ${p.loyang} loyang · oven ${p.menit} mnt${p.suhu === null ? '' : ` ${p.suhu}°C`} · dingin ${p.dingin} · kemas ${p.kemas}`)),
        actions(button('Ubah', () => dialogProduk(p), 'btn--small', { 'aria-label': `Ubah ${p.nama}` }),
          button('Hapus', () => aksi(() => {
            const dipakai = data.pesanan.filter((o) => o.produk === p.id).length;
            if (dipakai) throw new Error(`${p.nama} masih dipakai ${dipakai} pesanan. Hapus pesanannya dulu.`);
            hapus('Hapus produk?', p.nama, (d) => { d.produk = d.produk.filter((x) => x.id !== p.id); });
          }), 'btn--small btn--danger', { 'aria-label': `Hapus ${p.nama}` }))))) : hint('Belum ada produk. Mulai dari sini.'),
      actions(button('Tambah produk', () => dialogProduk(null), data.produk.length ? '' : 'btn--primary'))),
    fold('oven-pesanan', `Pesanan (${data.pesanan.length})`, data.pesanan.length <= 8,
      data.produk.length ? actions(button('Tambah pesanan', () => dialogPesanan(null), data.pesanan.length ? '' : 'btn--primary')) : hint('Tambah produk dulu, baru pesanan.'),
      data.pesanan.length ? h('ul', { class: 'daftar' }, [...data.pesanan].sort((a, b) => (a.tanggal + a.jam).localeCompare(b.tanggal + b.jam)).map((o) => h('li', {},
        h('div', {}, h('strong', {}, o.pemesan), h('p', { class: 'hint' }, `${o.jumlah} ${produk.get(o.produk)?.nama || 'produk hilang'} · ambil ${tulisHari(o.tanggal)} ${o.jam.replace(':', '.')}`)),
        actions(data.produk.length ? button('Ubah', () => dialogPesanan(o), 'btn--small', { 'aria-label': `Ubah ${o.pemesan}` }) : null,
          button('Hapus', () => hapus('Hapus pesanan?', `${o.pemesan}, ${o.jumlah} kue.`, (d) => {
            d.pesanan = d.pesanan.filter((x) => x.id !== o.id);
            d.jadwal = d.jadwal.filter((j) => j.pesanan !== o.id);
          }), 'btn--small btn--danger', { 'aria-label': `Hapus ${o.pemesan}` }))))) : null),
    data.pesanan.length ? viewHasil(data) : null,
  ];
}
