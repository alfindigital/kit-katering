// Zona Antar: zona, kurir, permintaan per tanggal. Tidak ada kolom nama, alamat, atau nomor.
import { h, button, hint, actions, pageHead, section, fold, field, textInput, numInput, select, formDialog, toast, salin } from './ui.js';
import { app, ubah, aksi, idBaru, tanggalAktif, pilihTanggal, hooks } from './ctx.js';
import { angkaDari } from './view-oven.js';
import { hitungAntar, teksRekap, rekapAman, kurirSiap } from './antar.js';
import { bacaRupiah, rupiah, ribuan } from './angka.js';
import { hariSah, jamSah, tulisHari, tulisJam, tulisWaktu } from './tanggal.js';
import { rapikan, linkWa, kunciNama } from './teks.js';
import { BATAS } from './skema.js';

const JANGAN = 'Nama wilayah saja. Jangan tulis alamat, nama orang, atau nomor.';

function dialogZona(z) {
  const nama = textInput(z?.nama, { maxlength: '30' });
  const menit = numInput(z?.menit);
  const ongkir = textInput(z ? ribuan(z.ongkir) : '', { inputmode: 'numeric' });
  formDialog(z ? 'Ubah zona' : 'Zona baru', [
    field('Nama zona', nama, JANGAN), field('Menit perjalanan sekali jalan', menit), field('Ongkir per pesanan (Rp)', ongkir, 'Tulis 0 kalau gratis.'),
  ], 'Simpan', () => {
    const rp = bacaRupiah(ongkir.value);
    if (rp === null) throw new Error('Ongkir: tulis angka saja, contoh 8000.');
    const baru = { id: z?.id || idBaru(), nama: rapikan(nama.value), menit: angkaDari(menit, 'Menit perjalanan', 0, 600), ongkir: rp };
    if (!baru.nama) throw new Error('Nama zona harus diisi.');
    ubah((d) => {
      if (d.zona.some((x) => x.id !== baru.id && kunciNama(x.nama) === kunciNama(baru.nama))) throw new Error('Sudah ada zona dengan nama itu.');
      const i = d.zona.findIndex((x) => x.id === baru.id);
      if (i < 0) { if (d.zona.length >= BATAS.zona) throw new Error(`Paling banyak ${BATAS.zona} zona.`); d.zona.push(baru); }
      else d.zona[i] = baru;
    });
    toast('Zona tersimpan.');
  });
}

function dialogKurir() {
  const k = app.store.data.kurir;
  const jumlah = numInput(k.jumlah);
  const kap = numInput(k.kapPesanan);
  const kotak = numInput(k.kapKotak);
  formDialog('Kurir', [
    field('Jumlah kurir', jumlah), field('Pesanan per sekali jalan', kap), field('Kotak per sekali jalan (boleh kosong)', kotak),
  ], 'Simpan', () => {
    const baru = { jumlah: angkaDari(jumlah, 'Jumlah kurir', 1, 100), kapPesanan: angkaDari(kap, 'Pesanan per jalan', 1, 1000), kapKotak: angkaDari(kotak, 'Kotak per jalan', 1, 100000, true) };
    ubah((d) => { d.kurir = baru; });
    toast('Kurir tersimpan.');
  });
}

function dialogPermintaan(tanggal, p) {
  const zona = app.store.data.zona;
  const pilih = select(zona.some((z) => z.id === p?.zona) ? p.zona : zona[0].id, zona.map((z) => [z.id, z.nama]));
  const jam = textInput(p?.jam || '12:00', { type: 'time' });
  const pesanan = numInput(p?.pesanan);
  const kotak = numInput(p?.kotak);
  formDialog(p ? 'Ubah permintaan' : `Antar ${tulisHari(tanggal)}`, [
    field('Zona', pilih), field('Jam tiba', jam), field('Jumlah pesanan', pesanan), field('Jumlah kotak', kotak),
  ], 'Simpan', () => {
    const baru = { id: p?.id || idBaru(), tanggal, zona: pilih.value, jam: jam.value, pesanan: angkaDari(pesanan, 'Jumlah pesanan', 1, 10000), kotak: angkaDari(kotak, 'Jumlah kotak', 0, 100000) };
    if (!jamSah(baru.jam)) throw new Error('Isi jam tiba.');
    ubah((d) => {
      const i = d.permintaan.findIndex((x) => x.id === baru.id);
      if (i < 0) { if (d.permintaan.length >= BATAS.permintaan) throw new Error(`Paling banyak ${BATAS.permintaan} baris antar. Hapus tanggal lama.`); d.permintaan.push(baru); }
      else d.permintaan[i] = baru;
    });
    toast('Tersimpan.');
  });
}

export function viewAntar() {
  const data = app.store.data;
  const k = data.kurir;
  const tanggal = tanggalAktif(data.permintaan);
  const pilih = textInput(tanggal, { type: 'date', min: '2000-01-01', max: '2100-12-31', id: 'tgl-antar' });
  pilih.addEventListener('change', () => { if (hariSah(pilih.value)) { pilihTanggal(pilih.value); hooks.render(); } });
  const hasil = hitungAntar(data, tanggal);
  const rows = data.permintaan.filter((p) => p.tanggal === tanggal);
  const namaZona = new Map(data.zona.map((z) => [z.id, z.nama]));
  const ambang = numInput(data.ambang, { maxlength: '3' });
  ambang.addEventListener('change', () => { if (!aksi(() => { const n = angkaDari(ambang, 'Batas kelompok', 2, 100); ubah((d) => { d.ambang = n; }); })) ambang.value = data.ambang; });
  const teks = () => teksRekap(hasil.baris, data.ambang, tanggal);
  return [
    pageHead('Zona Antar'),
    h('p', { class: 'lead' }, 'Zona mana yang kelebihan pesanan untuk kurirku, dan jam berapa berangkat?'),
    fold('antar-kurir', kurirSiap(k) ? `Kurir: ${k.jumlah} orang` : 'Kurir: belum diisi', !kurirSiap(k),
      kurirSiap(k) ? h('p', {}, `Sekali jalan ${k.kapPesanan} pesanan${k.kapKotak === null ? '' : ` dan ${k.kapKotak} kotak`}.`) : hint('Isi jumlah dan kapasitas kurir supaya perjalanan bisa dihitung.'),
      actions(button('Atur kurir', dialogKurir, kurirSiap(k) ? '' : 'btn--primary'))),
    fold('antar-zona', `Zona (${data.zona.length})`, !data.zona.length,
      hint(JANGAN),
      data.zona.length ? h('ul', { class: 'daftar' }, data.zona.map((z) => h('li', {},
        h('div', {}, h('strong', {}, z.nama), h('p', { class: 'hint' }, `${z.menit} menit · ongkir ${rupiah(z.ongkir)}`)),
        actions(button('Ubah', () => dialogZona(z), 'btn--small', { 'aria-label': `Ubah ${z.nama}` }),
          button('Hapus', () => aksi(() => {
            const n = data.permintaan.filter((p) => p.zona === z.id).length;
            if (n) throw new Error(`${z.nama} masih dipakai ${n} baris antar. Hapus barisnya dulu.`);
            formDialog('Hapus zona?', h('p', {}, z.nama), 'Hapus', () => ubah((d) => { d.zona = d.zona.filter((x) => x.id !== z.id); }), 'btn--danger');
          }), 'btn--small btn--danger', { 'aria-label': `Hapus ${z.nama}` }))))) : null,
      actions(button('Tambah zona', () => dialogZona(null), data.zona.length ? '' : 'btn--primary'))),
    field('Tanggal antar', pilih),
    section('Permintaan',
      data.zona.length ? actions(button('Tambah permintaan', () => dialogPermintaan(tanggal, null), rows.length ? '' : 'btn--primary')) : hint('Tambah zona dulu.'),
      rows.length ? fold('antar-baris', `${rows.length} baris`, rows.length <= 8, h('ul', { class: 'daftar' }, rows.map((p) => h('li', {},
        h('div', {}, h('strong', {}, `${p.jam.replace(':', '.')} ${namaZona.get(p.zona) || 'zona hilang'}`), h('p', { class: 'hint' }, `${p.pesanan} pesanan, ${p.kotak} kotak`)),
        actions(data.zona.length ? button('Ubah', () => dialogPermintaan(tanggal, p), 'btn--small', { 'aria-label': `Ubah permintaan ${namaZona.get(p.zona)} ${p.jam}` }) : null,
          button('Hapus', () => formDialog('Hapus baris?', h('p', {}, `${p.pesanan} pesanan.`), 'Hapus', () => ubah((d) => { d.permintaan = d.permintaan.filter((x) => x.id !== p.id); }), 'btn--danger'), 'btn--small btn--danger', { 'aria-label': `Hapus permintaan ${namaZona.get(p.zona)} ${p.jam}` })))))) : hint('Belum ada permintaan di tanggal ini.')),
    hasil.yatim ? h('p', { class: 'problems-box' }, `${hasil.yatim} baris tidak dihitung karena zonanya sudah tidak ada.`) : null,
    hasil.baris.length ? section('Per zona dan jam',
      hasil.peringatan.length ? h('div', { class: 'problems-box', role: 'status' }, h('h3', {}, 'Kurir tidak cukup'), h('ul', {}, hasil.peringatan.map((p) => h('li', {}, p.teks)))) : null,
      h('ul', { class: 'urutan' }, hasil.baris.map((x) => h('li', { class: x.lebih || x.lebihKotak ? 'urut urut--salah' : 'urut' },
        h('p', { class: 'urut__judul' }, h('strong', {}, `${tulisJam(x.tiba)} ${x.zona.nama}`)),
        h('p', {}, x.jalan === null ? `${x.pesanan} pesanan, ${x.kotak} kotak.` : `Berangkat paling lambat ${tulisWaktu(x.berangkat, tanggal)}. ${x.jalan} perjalanan.`),
        x.lebih ? h('p', { class: 'salah' }, `${x.lebih} pesanan berlebih untuk sekali jalan.`) : null,
        x.lebihKotak ? h('p', { class: 'salah' }, `${x.lebihKotak} kotak berlebih untuk sekali jalan.`) : null,
        h('dl', { class: 'tahap' }, [['Pesanan', String(x.pesanan)], ['Kotak', String(x.kotak)], ['Kapasitas sekali jalan', k.kapPesanan === null ? 'belum diisi' : `${k.kapPesanan} pesanan${k.kapKotak === null ? '' : `, ${k.kapKotak} kotak`}`], ['Total ongkir', rupiah(x.ongkir)]]
          .map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))))))),
      h('p', { class: 'total' }, `Ongkir hari ini ${rupiah(hasil.ongkir)}`),
      hint('Hitungan kurir: sibuk dari berangkat sampai kembali (2 × menit perjalanan), tanpa waktu serah terima. Tambahkan cadangan waktu sendiri.')) : null,
    hasil.baris.length ? section('Rekap untuk dibagikan',
      field('Sembunyikan kelompok dengan pesanan kurang dari', ambang, 'Supaya satu orang tidak bisa ditebak, termasuk untuk rekap antar jemput perempuan. Total seluruhnya sengaja tidak ditulis.'),
      h('pre', { class: 'pratinjau', tabindex: '0' }, teks()),
      rekapAman(hasil.baris, data.ambang).adaSembunyi ? hint('Kadang kelompok yang cukup besar ikut disembunyikan, supaya angka kecil tidak bisa dihitung balik.') : null,
      actions(button('Salin rekap', () => salin(teks())),
        h('a', { class: 'btn', href: linkWa(teks()), target: '_blank', rel: 'noopener noreferrer' }, 'Kirim lewat WhatsApp'))) : null,
  ];
}
