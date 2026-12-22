// Data: tema, cadangan, pemulihan, data rusak, hapus.
import { h, button, hint, actions, pageHead, section, field, fileInput, textInput, select, toast, formDialog, download } from './ui.js';
import { app, aksi, hooks, tema, mulaiContoh, hariIni } from './ctx.js';
import { bacaCadangan, MAKS_CADANGAN } from './store.js';
import { dataKosong } from './skema.js';
import { namaBerkas } from './teks.js';
import { tulisHari } from './tanggal.js';

const unduhCadangan = () => download(namaBerkas(app.contoh ? 'cadangan-contoh' : 'cadangan', hariIni(), 'json'), app.store.cadangan(), 'application/json');
const unduhMentah = () => download(namaBerkas('isi-mentah', hariIni(), 'txt'), app.store.raw, 'text/plain;charset=utf-8');
const ringkas = (d) => `${d.pesanan.length} pesanan oven, ${d.porsi.length} baris rekap, ${d.permintaan.length} baris antar`;

async function pulihkan(file) {
  let hasil;
  try {
    hasil = file.size > MAKS_CADANGAN ? { galat: 'Berkas terlalu besar untuk cadangan Kit Katering.' } : bacaCadangan(await file.text());
  } catch { hasil = { galat: 'Berkas tidak bisa dibaca.' }; }
  if (hasil.galat) { aksi(() => { throw new Error(`${hasil.galat} Datamu tidak diubah.`); }); return; }
  formDialog('Ganti semua data?', [
    h('p', {}, `Cadangan ${tulisHari(hasil.dibuat) || 'tanpa tanggal'} berisi ${ringkas(hasil.data)}.`),
    h('p', { class: 'problems-box' }, `Semua data${app.contoh ? ' contoh' : ''} yang sekarang ada akan diganti, bukan digabung.`),
    hasil.rusak ? h('p', { class: 'note' }, `${hasil.rusak} catatan di berkas ini rusak. Sisanya dipulihkan, yang rusak disimpan terpisah dan tidak dihitung.`) : null,
    app.store.rusakTotal ? null : actions(button('Unduh dulu data sekarang', unduhCadangan)),
  ], 'Ganti semua', () => {
    app.store.pulihkan(hasil.data);
    toast('Data dipulihkan.');
    hooks.render();
  }, 'btn--danger');
}

export function viewData() {
  const s = app.store;
  const temaPilih = select(tema.get(), [['', 'Ikut HP'], ['terang', 'Terang'], ['gelap', 'Gelap']]);
  temaPilih.addEventListener('change', () => tema.set(temaPilih.value));
  const pulih = fileInput('Pulihkan dari cadangan (berkas .json)', '.json,application/json', (f) => pulihkan(f[0]));
  if (s.rusakTotal) {
    return [
      pageHead('Data'),
      h('div', { class: 'problems-box', role: 'alert' }, h('h2', {}, 'Data tersimpan rusak'), h('p', {}, 'Isinya tidak diubah. Unduh dulu, baru pilih pulihkan cadangan atau mulai baru.')),
      actions(button('Unduh isi mentah', unduhMentah, 'btn--primary'),
        button('Mulai data baru', () => formDialog('Mulai data baru?', h('p', {}, 'Isi yang rusak disalin ke tempat terpisah di browser ini, lalu aplikasi mulai kosong.'), 'Mulai baru', () => { s.mulaiBaru(); hooks.render(); }, 'btn--danger'), 'btn--danger')),
      pulih,
    ];
  }
  return [
    pageHead('Data'),
    field('Tema', temaPilih),
    section('Cadangan',
      h('p', {}, `Sekarang tersimpan: ${ringkas(s.data)}.`),
      hint('Cadangan berisi semua catatan, termasuk nama pemesan. Tidak dikunci kata sandi. Simpan di tempat aman.'),
      actions(button('Unduh cadangan', () => { unduhCadangan(); toast('Cadangan diunduh.'); }, 'btn--primary')),
      pulih),
    section('Penyimpanan',
      hint('Data ada di browser HP ini saja. Menghapus data situs atau mengganti HP menghilangkannya, jadi buat cadangan.')),
    section('Lainnya',
      app.contoh ? null : actions(button('Coba contoh', () => aksi(() => { mulaiContoh(); location.hash = '#/'; }))),
      actions(button(app.contoh ? 'Hapus isi contoh' : 'Hapus semua data', () => {
        const ketik = textInput('', { autocapitalize: 'characters' });
        formDialog('Hapus semua data?', [
          h('p', { class: 'problems-box' }, 'Semua catatan hilang dan tidak bisa dikembalikan tanpa berkas cadangan.'),
          actions(button('Unduh cadangan dulu', unduhCadangan)),
          field('Ketik HAPUS untuk melanjutkan', ketik),
        ], 'Hapus semua', () => {
          if (ketik.value.trim() !== 'HAPUS') throw new Error('Ketik HAPUS (huruf besar).');
          s.tulis(dataKosong());
          toast('Semua data dihapus.');
          hooks.render();
        }, 'btn--danger');
      }, 'btn--danger'))),
  ];
}
