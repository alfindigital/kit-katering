// Rekap Dapur: menu, pesanan per tanggal, total, label kotak, daftar belanja.
import { h, button, hint, actions, pageHead, section, fold, field, textInput, numInput, textArea, select, table, formDialog, toast, salin, download, printSheet, fill } from './ui.js';
import { app, ubah, aksi, idBaru, tanggalAktif, pilihTanggal, hooks } from './ctx.js';
import { angkaDari } from './view-oven.js';
import { rekap, label, belanja, bacaTempel, barisTanggal, totalPorsi, simpanKode, petaKode, kunciBahan, jenisSatuan, tulisJumlah, csvRekap, csvBelanja, MAKS_PORSI_BARIS, MAKS_PORSI_HARI, MAKS_BARIS_HARI } from './rekap.js';
import { bacaTakaran, bacaRupiah, isiTakaran, rupiah, ribuan, MENDUA } from './angka.js';
import { hariSah, tulisHari } from './tanggal.js';
import { rapikan, kunciNama, linkWa, namaBerkas } from './teks.js';
import { BATAS } from './skema.js';

const SATUAN = 'gram, kg, ons, ml, liter, butir, buah, ikat, sdm, sdt';

export function takarDari(teks, label2) {
  const n = bacaTakaran(teks);
  if (n === MENDUA) throw new Error(`${label2}: "${teks.trim()}" bisa berarti dua angka. Tulis tanpa pemisah ribuan (1500) atau satu-dua angka di belakang koma (1,5).`);
  if (n === null) throw new Error(`${label2}: "${teks.trim()}" bukan angka yang dikenali. Contoh: 150 atau 0,15.`);
  return n;
}

// "nama; jumlah" per baris
function bacaLauk(teks) {
  return teks.split('\n').map((l, i) => [l, i]).filter(([l]) => l.trim()).map(([l, i]) => {
    const b = l.split(';').map(rapikan);
    if (b.length > 2) throw new Error(`Lauk baris ${i + 1}: cukup "nama; jumlah".`);
    const qty = b[1] === undefined || b[1] === '' ? 1 : angkaDari({ value: b[1] }, `Lauk baris ${i + 1}, jumlah`, 1, 100);
    return { nama: b[0], qty };
  });
}
function bacaResep(teks) {
  return teks.split('\n').map((l, i) => [l, i]).filter(([l]) => l.trim()).map(([l, i]) => {
    const b = l.split(';').map(rapikan);
    if (b.length !== 3 || !b[0] || !b[2]) throw new Error(`Resep baris ${i + 1}: tulis "bahan; takaran; satuan".`);
    const takar = takarDari(b[1], `Resep baris ${i + 1}`);
    if (!takar) throw new Error(`Resep baris ${i + 1}: takaran harus lebih dari 0.`);
    return { bahan: b[0], takar, satuan: b[2].toLowerCase() };
  });
}

function dialogMenu(m) {
  const nama = textInput(m?.nama, { maxlength: '40' });
  const lauk = textArea((m?.lauk || []).map((l) => `${l.nama}; ${l.qty}`).join('\n'), { rows: '4' });
  const resep = textArea((m?.resep || []).map((r) => `${r.bahan}; ${isiTakaran(r.takar)}; ${r.satuan}`).join('\n'), { rows: '5' });
  formDialog(m ? 'Ubah menu' : 'Menu baru', [
    field('Nama menu', nama),
    field('Isi kotak, satu per baris: nama; jumlah', lauk, 'Contoh: Ayam goreng; 1'),
    field('Resep per porsi: bahan; takaran; satuan', resep, `Boleh kosong. Contoh: Beras; 100; gram. Satuan: ${SATUAN}.`),
  ], 'Simpan', () => {
    const baru = { id: m?.id || idBaru(), nama: rapikan(nama.value), lauk: bacaLauk(lauk.value), resep: bacaResep(resep.value) };
    if (!baru.nama) throw new Error('Nama menu harus diisi.');
    if (baru.nama.includes(';')) throw new Error('Nama menu tidak boleh memakai titik koma.');
    ubah((d) => {
      if (d.menu.some((x) => x.id !== baru.id && kunciNama(x.nama) === kunciNama(baru.nama))) throw new Error('Sudah ada menu dengan nama itu.');
      const i = d.menu.findIndex((x) => x.id === baru.id);
      if (i < 0) { if (d.menu.length >= BATAS.menu) throw new Error(`Paling banyak ${BATAS.menu} menu.`); d.menu.push(baru); }
      else d.menu[i] = baru;
    });
    toast('Menu tersimpan.');
  });
}

// Batas per tanggal supaya label dan layar tetap lancar.
function cekBatas(d, tanggal) {
  const rows = barisTanggal(d, tanggal);
  if (rows.length > MAKS_BARIS_HARI) throw new Error(`Paling banyak ${MAKS_BARIS_HARI} baris per tanggal.`);
  if (totalPorsi(rows) > MAKS_PORSI_HARI) throw new Error(`Paling banyak ${MAKS_PORSI_HARI} porsi per tanggal.`);
  if (d.porsi.length > BATAS.porsi) throw new Error(`Paling banyak ${BATAS.porsi} baris pesanan tersimpan. Hapus tanggal lama.`);
}

function dialogPorsi(tanggal, r) {
  const menu = app.store.data.menu;
  const divisi = textInput(r?.divisi, { maxlength: '40' });
  const pilih = select(menu.some((m) => m.id === r?.menu) ? r.menu : menu[0].id, menu.map((m) => [m.id, m.nama]));
  const jumlah = numInput(r?.jumlah);
  const catatan = textInput(r?.catatan, { maxlength: '80' });
  formDialog(r ? 'Ubah baris' : `Pesanan ${tulisHari(tanggal)}`, [
    field('Divisi atau kelompok', divisi), field('Menu', pilih), field('Jumlah porsi', jumlah),
    field('Catatan (boleh kosong)', catatan, 'Contoh: tanpa sambal'),
  ], 'Simpan', () => {
    const baru = { id: r?.id || idBaru(), tanggal, divisi: rapikan(divisi.value), menu: pilih.value, jumlah: angkaDari(jumlah, 'Jumlah porsi', 1, MAKS_PORSI_BARIS), catatan: rapikan(catatan.value) };
    if (!baru.divisi) throw new Error('Divisi harus diisi.');
    ubah((d) => {
      const i = d.porsi.findIndex((x) => x.id === baru.id);
      if (i < 0) d.porsi.push(baru); else d.porsi[i] = baru;
      cekBatas(d, tanggal);
      simpanKode(d);
    });
    toast('Pesanan tersimpan.');
  });
}

let draf = ''; // teks tempel bertahan saat halaman digambar ulang
function tempel(tanggal) {
  const area = textArea(draf, { rows: '5', maxlength: '40000' });
  const pratinjau = h('div', { 'aria-live': 'polite' });
  const tampil = () => {
    draf = area.value;
    const hasil = bacaTempel(area.value, app.store.data.menu);
    const sah = hasil.filter((x) => x.baris);
    const galat = hasil.filter((x) => x.galat);
    fill(pratinjau, hasil.length ? [
      h('p', {}, `${hasil.length} baris: ${sah.length} siap, ${galat.length} bermasalah.`),
      galat.length ? h('ul', { class: 'salah' }, galat.map((x) => h('li', {}, `Baris ${x.no}: ${x.galat}`))) : null,
      sah.length ? fold('tempel-pratinjau', `Lihat ${sah.length} baris yang siap`, sah.length <= 12, table('Pratinjau', ['Divisi', 'Menu', 'Jumlah', 'Catatan'], sah.map((x) => [x.baris.divisi, x.namaMenu, x.baris.jumlah, x.baris.catatan]))) : null,
      sah.length ? actions(button(`Tambahkan ${sah.length} baris`, () => aksi(() => {
        const sisa = galat.map((x) => x.mentah).join('\n');
        const sebelum = draf;
        draf = sisa;
        try {
          ubah((d) => {
            d.porsi.push(...sah.map((x) => ({ id: idBaru(), tanggal, ...x.baris })));
            cekBatas(d, tanggal);
            simpanKode(d);
          });
        } catch (err) { draf = sebelum; throw err; }
        toast(galat.length ? `${sah.length} masuk. ${galat.length} baris bermasalah masih di kotak.` : `${sah.length} baris masuk.`);
      }), 'btn--primary')) : null,
    ] : null);
  };
  area.addEventListener('input', tampil);
  tampil();
  return fold('dapur-tempel', 'Tempel banyak baris', Boolean(draf),
    field('Satu baris: divisi; menu; jumlah; catatan', area, 'Contoh: Keuangan; Nasi ayam; 2; tanpa sambal'), pratinjau);
}

function dialogKode(d) {
  const kode = textInput(d.kode, { maxlength: '6', autocapitalize: 'characters' });
  formDialog(`Kode untuk ${d.divisi}`, field('Kode singkat (huruf atau angka, paling panjang 6)', kode), 'Simpan', () => {
    const k = kode.value.trim().toUpperCase();
    if (!/^[A-Z0-9]{1,6}$/.test(k)) throw new Error('Kode harus 1 sampai 6 huruf atau angka.');
    ubah((data) => {
      simpanKode(data);
      const nama = kunciNama(d.divisi);
      const lain = [...petaKode(data)].find(([n, v]) => n !== nama && v === k);
      if (lain) throw new Error(`Kode ${k} sudah dipakai divisi lain.`);
      data.kode.find((x) => kunciNama(x.divisi) === nama).kode = k;
    });
    toast('Kode tersimpan.');
  });
}

function dialogBahan(b) {
  const set = app.store.data.bahan.find((x) => kunciBahan(x.bahan, x.satuan) === b.kunci);
  const pilihan = b.jenis === 'massa' ? ['kg', 'gram', 'ons'] : b.jenis === 'cair' ? ['liter', 'ml'] : [b.jenis.slice(2)];
  const satuan = select(set && pilihan.includes(set.satuan) ? set.satuan : pilihan[0], pilihan.map((s) => [s, s]));
  // satuan lama yang tidak ada di pilihan (mis. "g") diubah dulu ke pilihan pertama
  const pindah = (v) => {
    if (v === null || v === undefined) return '';
    const dasar = v * Number(jenisSatuan(set.satuan).kali);
    const hasil = dasar / Number(jenisSatuan(satuan.value).kali);
    return Number.isInteger(hasil) ? isiTakaran(hasil) : '';
  };
  const stok = textInput(pindah(set?.stok), { inputmode: 'decimal' });
  const isi = textInput(pindah(set?.isi), { inputmode: 'decimal' });
  const harga = textInput(set?.harga === null || set?.harga === undefined ? '' : ribuan(set.harga), { inputmode: 'numeric' });
  formDialog(`Stok dan kemasan: ${b.bahan}`, [
    field('Satuan untuk stok dan kemasan', satuan),
    field('Stok di dapur', stok, 'Kosong berarti tidak ada stok.'),
    field('Isi satu kemasan dari pemasok', isi, 'Contoh: karung 5 kg, tulis 5 dengan satuan kg.'),
    field('Harga per kemasan (Rp)', harga, 'Boleh kosong: total ditandai belum lengkap.'),
  ], 'Simpan', () => {
    const s = stok.value.trim() ? takarDari(stok.value, 'Stok') : null;
    const k = isi.value.trim() ? takarDari(isi.value, 'Isi kemasan') : null;
    if (k === 0) throw new Error('Isi kemasan harus lebih dari 0, atau kosongkan.');
    let rp = null;
    if (harga.value.trim()) {
      rp = bacaRupiah(harga.value);
      if (rp === null) throw new Error('Harga: tulis angka saja, contoh 75000.');
    }
    ubah((d) => {
      d.bahan = d.bahan.filter((x) => kunciBahan(x.bahan, x.satuan) !== b.kunci);
      d.bahan.push({ bahan: b.bahan, satuan: satuan.value, stok: s, isi: k, harga: rp });
    });
    toast('Tersimpan.');
  });
}

const PER_LEMBAR = [['21', '21 label per lembar A4'], ['24', '24 label per lembar A4'], ['potong', 'Kotak dengan garis potong']];
function cetakLabel(data, tanggal, jenis) {
  const semua = label(data, tanggal);
  // teks panjang dicetak lebih kecil supaya tidak ada yang terpotong
  const satu = (l) => h('div', { class: (l.divisi + l.menu + l.catatan).length > 70 ? 'label label--padat' : 'label' }, h('p', { class: 'label__kode' }, l.kode), h('p', { class: 'label__divisi' }, l.divisi), h('p', {}, l.menu), l.catatan ? h('p', { class: 'label__catatan' }, l.catatan) : null);
  if (jenis === 'potong') { printSheet(h('div', { class: 'potong' }, semua.map(satu))); return; }
  const per = Number(jenis);
  const lembar = [];
  for (let i = 0; i < semua.length; i += per) lembar.push(h('div', { class: `lembar lembar--${per}` }, semua.slice(i, i + per).map(satu)));
  printSheet(lembar);
}

function lembarBelanja(tanggal, hasil) {
  return h('div', { class: 'kertas' }, h('h1', {}, `Daftar belanja ${tulisHari(tanggal)}`),
    h('table', { class: 'cetaktabel' }, h('thead', {}, h('tr', {}, ['Bahan', 'Beli', 'Kemasan', 'Perkiraan harga', 'Cek'].map((x) => h('th', {}, x)))),
      h('tbody', {}, hasil.baris.map((b) => h('tr', {}, h('td', {}, b.bahan), h('td', {}, tulisJumlah(b.beli, b.jenis)),
        h('td', {}, b.kemasan === null || !b.isi ? '' : `${b.kemasan} × ${tulisJumlah(b.isi, b.jenis)}`), h('td', {}, b.subtotal === null ? 'belum ada' : rupiah(b.subtotal)), h('td', { class: 'kotakcek' }, ''))))),
    h('p', {}, `Total${hasil.lengkap ? '' : ' (BELUM LENGKAP)'}: ${rupiah(hasil.total)}`),
    hasil.tanpaResep.length ? h('p', {}, `Belum terhitung (tanpa resep): ${hasil.tanpaResep.map(([n, j]) => `${n} ${j} porsi`).join(', ')}.`) : null);
}

export function teksBelanja(tanggal, hasil) {
  const out = [`Belanja ${tulisHari(tanggal)}`];
  for (const b of hasil.baris) if (b.beli > 0n) out.push(`- ${b.bahan}: ${tulisJumlah(b.beli, b.jenis)}${b.isi ? ` (${b.kemasan} × ${tulisJumlah(b.isi, b.jenis)})` : ''}`);
  if (hasil.tanpaResep.length) out.push(`Belum terhitung (tanpa resep): ${hasil.tanpaResep.map(([n, j]) => `${n} ${j} porsi`).join(', ')}.`);
  out.push(`Total${hasil.lengkap ? '' : ' belum lengkap'}: ${rupiah(hasil.total)}`);
  return out.join('\n');
}

function viewBelanja(data, tanggal) {
  const hasil = belanja(data, tanggal);
  const persen = numInput(data.persen, { maxlength: '3' });
  persen.addEventListener('change', () => { if (!aksi(() => { const n = angkaDari(persen, 'Cadangan persen', 0, 200, true) ?? 0; ubah((d) => { d.persen = n; }); })) persen.value = data.persen; });
  const teks = () => teksBelanja(tanggal, hasil);
  return section('Daftar belanja',
    field('Cadangan tambahan (%)', persen, 'Ditambahkan ke kebutuhan sebelum dikurangi stok.'),
    hasil.tanpaResep.length ? h('p', { class: 'problems-box' }, `Belum terhitung karena tanpa resep: ${hasil.tanpaResep.map(([n, j]) => `${n} (${j} porsi)`).join(', ')}.`) : null,
    hasil.baris.length ? h('ul', { class: 'daftar' }, hasil.baris.map((b) => h('li', {},
      h('div', {}, h('strong', {}, `${b.bahan}: beli ${tulisJumlah(b.beli, b.jenis)}`),
        h('p', { class: 'hint' }, `Perlu ${tulisJumlah(b.perlu, b.jenis)}, stok ${tulisJumlah(b.stok, b.jenis)}${b.isi && b.kemasan !== null ? `. ${b.kemasan} kemasan isi ${tulisJumlah(b.isi, b.jenis)}` : ''}. ${b.subtotal === null ? 'Harga belum lengkap.' : rupiah(b.subtotal)}`),
        b.bentrok ? h('p', { class: 'salah' }, `Satuan ${b.bahan} tidak bisa digabung. Samakan satuannya di resep.`) : null),
      actions(button('Stok dan kemasan', () => dialogBahan(b), 'btn--small', { 'aria-label': `Stok dan kemasan ${b.bahan}` })))))
      : hint('Belum ada bahan. Isi resep di menu.'),
    h('p', { class: 'total' }, `Total ${hasil.lengkap ? '' : 'BELUM LENGKAP '}${rupiah(hasil.total)}`),
    hasil.lengkap ? null : hint('Total hanya menjumlah bahan yang harga dan isi kemasannya sudah diisi.'),
    actions(
      button('Cetak belanja', () => printSheet(lembarBelanja(tanggal, hasil))),
      button('Salin teks', () => salin(teks())),
      h('a', { class: 'btn', href: linkWa(teks()), target: '_blank', rel: 'noopener noreferrer' }, 'Kirim lewat WhatsApp'),
      button('CSV belanja', () => download(namaBerkas('belanja', tanggal, 'csv'), csvBelanja(data, tanggal), 'text/csv;charset=utf-8'))));
}

export function teksRekapDapur(tanggal, r) {
  const out = [`Rekap dapur ${tulisHari(tanggal)}: ${r.total} porsi`, '', 'Menu:'];
  for (const [n, j] of r.perMenu) out.push(`- ${n}: ${j}`);
  if (r.perLauk.length) { out.push('', 'Lauk:'); for (const l of r.perLauk) out.push(`- ${l.nama}: ${l.jumlah}`); }
  out.push('', 'Per divisi:');
  for (const d of r.divisi) out.push(`- ${d.divisi} (${d.kode}): ${d.total}`);
  if (r.catatan.length) { out.push('', 'CATATAN KHUSUS:'); for (const c of r.catatan) out.push(`- ${c.divisi}, ${c.menu} × ${c.jumlah}: ${c.catatan}`); }
  return out.join('\n');
}

let jenisLabel = '21';
export function viewRekap() {
  const data = app.store.data;
  const tanggal = tanggalAktif(data.porsi);
  const pilih = textInput(tanggal, { type: 'date', min: '2000-01-01', max: '2100-12-31', id: 'tgl-dapur' });
  pilih.addEventListener('change', () => { if (hariSah(pilih.value)) { pilihTanggal(pilih.value); hooks.render(); } });
  const r = rekap(data, tanggal);
  const rows = barisTanggal(data, tanggal);
  const namaMenu = new Map(data.menu.map((m) => [m.id, m.nama]));
  const jenis = select(jenisLabel, PER_LEMBAR, { id: 'jenis-label' });
  jenis.addEventListener('change', () => { jenisLabel = jenis.value; });
  const teks = () => teksRekapDapur(tanggal, r);
  return [
    pageHead('Rekap Dapur'),
    h('p', { class: 'lead' }, 'Total masak berapa, belanja apa, dan kotak mana untuk divisi mana?'),
    fold('dapur-menu', `Menu (${data.menu.length})`, !data.menu.length,
      data.menu.length ? h('ul', { class: 'daftar' }, data.menu.map((m) => h('li', {},
        h('div', {}, h('strong', {}, m.nama), h('p', { class: 'hint' }, `${m.lauk.map((l) => `${l.nama} ${l.qty}`).join(', ') || 'Tanpa rincian lauk'} · ${m.resep.length ? `${m.resep.length} bahan` : 'tanpa resep'}`)),
        actions(button('Ubah', () => dialogMenu(m), 'btn--small', { 'aria-label': `Ubah ${m.nama}` }),
          button('Hapus', () => aksi(() => {
            const n = data.porsi.filter((x) => x.menu === m.id).length;
            if (n) throw new Error(`${m.nama} masih dipakai ${n} baris pesanan. Hapus barisnya dulu.`);
            formDialog('Hapus menu?', h('p', {}, m.nama), 'Hapus', () => ubah((d) => { d.menu = d.menu.filter((x) => x.id !== m.id); }), 'btn--danger');
          }), 'btn--small btn--danger', { 'aria-label': `Hapus ${m.nama}` }))))) : hint('Belum ada menu. Mulai dari sini.'),
      actions(button('Tambah menu', () => dialogMenu(null), data.menu.length ? '' : 'btn--primary'))),
    field('Tanggal masak', pilih),
    section('Pesanan',
      data.menu.length ? [actions(button('Tambah pesanan', () => dialogPorsi(tanggal, null), rows.length ? '' : 'btn--primary')), tempel(tanggal)] : hint('Tambah menu dulu.'),
      rows.length ? fold('dapur-baris', `${rows.length} baris, ${r.total} porsi`, rows.length <= 8,
        h('ul', { class: 'daftar' }, rows.map((x) => h('li', {},
          h('div', {}, h('strong', {}, `${x.divisi}: ${x.jumlah}`), h('p', { class: 'hint' }, `${namaMenu.get(x.menu) || 'menu hilang'}${x.catatan ? ` · ${x.catatan}` : ''}`)),
          actions(data.menu.length ? button('Ubah', () => dialogPorsi(tanggal, x), 'btn--small', { 'aria-label': `Ubah baris ${x.divisi} ${x.jumlah}` }) : null,
            button('Hapus', () => formDialog('Hapus baris?', h('p', {}, `${x.divisi}, ${x.jumlah} porsi.`), 'Hapus', () => ubah((d) => { d.porsi = d.porsi.filter((y) => y.id !== x.id); }), 'btn--danger'), 'btn--small btn--danger', { 'aria-label': `Hapus baris ${x.divisi} ${x.jumlah}` })))))) : hint('Belum ada pesanan di tanggal ini.')),
    rows.length ? [
      section(`Total masak: ${r.total} porsi`,
        r.catatan.length ? h('div', { class: 'note' }, h('h3', {}, 'Catatan khusus'), h('ul', {}, r.catatan.map((c) => h('li', {}, h('strong', {}, `${c.divisi}: ${c.catatan}`), ` (${c.menu} × ${c.jumlah})`)))) : null,
        table('Per menu', ['Menu', 'Porsi'], r.perMenu),
        r.perLauk.length ? table('Per lauk', ['Lauk', 'Jumlah'], r.perLauk.map((l) => [l.nama, l.jumlah])) : null,
        h('h3', {}, 'Per divisi'),
        h('ul', { class: 'daftar' }, r.divisi.map((d) => h('li', {},
          h('div', {}, h('strong', {}, `${d.divisi} (${d.kode}): ${d.total}`), h('p', { class: 'hint' }, d.rows.map((x) => `${x.namaMenu} ${x.jumlah}${x.catatan ? `, ${x.catatan}` : ''}`).join(' · '))),
          actions(button('Ubah kode', () => dialogKode(d), 'btn--small', { 'aria-label': `Ubah kode ${d.divisi}` }))))),
        actions(
          button('Salin teks', () => salin(teks())),
          h('a', { class: 'btn', href: linkWa(teks()), target: '_blank', rel: 'noopener noreferrer' }, 'Kirim lewat WhatsApp'),
          button('CSV rekap', () => download(namaBerkas('rekap', tanggal, 'csv'), csvRekap(data, tanggal), 'text/csv;charset=utf-8')))),
      section('Label kotak',
        h('p', {}, `${r.total} label, satu untuk tiap porsi.`),
        field('Bentuk lembar', jenis),
        actions(button(`Cetak ${r.total} label`, () => aksi(() => cetakLabel(data, tanggal, jenis.value)), 'btn--primary')),
        hint('Di jendela cetak pilih kertas A4 dan skala 100%.')),
      viewBelanja(data, tanggal),
    ] : null,
  ];
}
