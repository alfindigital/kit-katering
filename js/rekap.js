// Rekap dapur: total menu dan lauk, label kotak, daftar belanja. Murni. Belanja dihitung dengan BigInt.
import { BATAS } from './skema.js';
import { kunciNama, rapikan, csv } from './teks.js';
import { bacaUtuh, tulisTakaran } from './angka.js';

export const MAKS_PORSI_BARIS = 2000;
export const MAKS_PORSI_HARI = BATAS.porsiHari;
export const MAKS_BARIS_HARI = BATAS.barisHari;

// satuan yang bisa diubah: [jenis, kelipatan ke satuan dasar]. Dasarnya gram dan ml.
const UBAH = { kg: ['massa', 1000], ons: ['massa', 100], gram: ['massa', 1], g: ['massa', 1], gr: ['massa', 1], liter: ['cair', 1000], l: ['cair', 1000], ltr: ['cair', 1000], ml: ['cair', 1] };
export function jenisSatuan(satuan) {
  const k = kunciNama(satuan);
  return Object.hasOwn(UBAH, k) ? { jenis: UBAH[k][0], kali: BigInt(UBAH[k][1]) } : { jenis: 'u:' + k, kali: 1n };
}
export const kunciBahan = (bahan, satuan) => `${kunciNama(bahan)}\n${jenisSatuan(satuan).jenis}`;

// Jumlah dasar (seperseribu gram/ml/satuan) ditulis dengan satuan yang enak dibaca.
export function tulisJumlah(dasar, jenis) {
  if (jenis === 'massa') return dasar >= 1000000n ? `${tulisKecil(dasar, 1000n)} kg` : `${tulisTakaran(dasar)} gram`;
  if (jenis === 'cair') return dasar >= 1000000n ? `${tulisKecil(dasar, 1000n)} liter` : `${tulisTakaran(dasar)} ml`;
  return `${tulisTakaran(dasar)} ${jenis.slice(2)}`;
}
// dasar / kali dalam seperseribu, dengan sisa desimal ditulis penuh
function tulisKecil(dasar, kali) {
  const penuh = dasar * 1000n / kali; // seperjuta satuan besar
  const bulat = tulisTakaran(penuh / 1000000n * 1000n);
  const sisa = String(penuh % 1000000n).padStart(6, '0').replace(/0+$/, '');
  return sisa ? `${bulat},${sisa}` : bulat;
}

export const barisTanggal = (data, tanggal) => data.porsi.filter((r) => r.tanggal === tanggal);
export const totalPorsi = (rows) => rows.reduce((a, r) => a + r.jumlah, 0);

export function kodeOtomatis(divisi, dipakai) {
  const huruf = divisi.normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const dasar = huruf.slice(0, 3) || 'DIV';
  let kode = dasar;
  for (let i = 2; dipakai.has(kode); i += 1) kode = dasar + i;
  return kode;
}
// Kode tiap divisi: yang tersimpan dipakai, sisanya dibuatkan dan tetap unik.
export function petaKode(data) {
  const peta = new Map(data.kode.map((k) => [kunciNama(k.divisi), k.kode]));
  const dipakai = new Set(peta.values());
  for (const r of data.porsi) {
    const k = kunciNama(r.divisi);
    if (peta.has(k)) continue;
    const kode = kodeOtomatis(r.divisi, dipakai);
    peta.set(k, kode);
    dipakai.add(kode);
  }
  return peta;
}
// Dipanggil saat menyimpan, supaya kode tidak berubah ketika baris lain dihapus.
export function simpanKode(data) {
  const peta = petaKode(data);
  const ada = new Set(data.kode.map((k) => kunciNama(k.divisi)));
  for (const r of data.porsi) {
    const k = kunciNama(r.divisi);
    if (!ada.has(k)) { ada.add(k); data.kode.push({ divisi: rapikan(r.divisi), kode: peta.get(k) }); }
  }
}

export function rekap(data, tanggal) {
  const rows = barisTanggal(data, tanggal);
  const menu = new Map(data.menu.map((m) => [m.id, m]));
  const perMenu = new Map();
  const perLauk = new Map();
  const perDivisi = new Map();
  const catatan = [];
  for (const r of rows) {
    const m = menu.get(r.menu);
    const nama = m ? m.nama : '(menu sudah tidak ada)';
    perMenu.set(nama, (perMenu.get(nama) || 0) + r.jumlah);
    for (const l of m?.lauk || []) {
      const k = kunciNama(l.nama);
      const x = perLauk.get(k) || { nama: rapikan(l.nama), jumlah: 0 };
      x.jumlah += l.qty * r.jumlah;
      perLauk.set(k, x);
    }
    const d = perDivisi.get(kunciNama(r.divisi)) || { divisi: rapikan(r.divisi), rows: [], total: 0 };
    d.rows.push({ ...r, namaMenu: nama });
    d.total += r.jumlah;
    perDivisi.set(kunciNama(r.divisi), d);
    if (r.catatan) catatan.push({ divisi: d.divisi, menu: nama, jumlah: r.jumlah, catatan: r.catatan });
  }
  const kode = petaKode(data);
  return {
    total: totalPorsi(rows),
    perMenu: [...perMenu],
    perLauk: [...perLauk.values()],
    divisi: [...perDivisi.entries()].map(([k, d]) => ({ ...d, kode: kode.get(k) })),
    catatan,
  };
}

// Satu label per porsi, dinomori per divisi.
export function label(data, tanggal) {
  const out = [];
  for (const d of rekap(data, tanggal).divisi) {
    const lebar = Math.max(2, String(d.total).length);
    const dua = (n) => String(n).padStart(lebar, '0');
    let no = 0;
    for (const r of d.rows) {
      for (let i = 0; i < r.jumlah; i += 1) {
        no += 1;
        out.push({ kode: `${d.kode}-${dua(no)}/${dua(d.total)}`, divisi: d.divisi, menu: r.namaMenu, catatan: r.catatan });
      }
    }
  }
  return out;
}

// Tempel banyak baris "divisi; menu; jumlah; catatan". Setiap baris berisi menghasilkan satu hasil, sah atau galat.
export function bacaTempel(teks, menuList) {
  const menu = new Map(menuList.map((m) => [kunciNama(m.nama), m]));
  const hasil = [];
  String(teks).split(/\r?\n/).forEach((mentah, i) => {
    if (!mentah.trim()) return;
    const bagian = mentah.split(';');
    const [divisi = '', namaMenu = '', jml = ''] = bagian.map(rapikan);
    const catatan = rapikan(bagian.slice(3).join(';'));
    const galat = [];
    if (bagian.length < 3) galat.push('Harus ada divisi; menu; jumlah.');
    else {
      if (!divisi) galat.push('Divisi kosong.');
      else if (divisi.length > 40) galat.push('Nama divisi lebih dari 40 huruf.');
      if (!menu.has(kunciNama(namaMenu))) galat.push(namaMenu ? `Menu "${namaMenu}" belum ada.` : 'Menu kosong.');
      if (bacaUtuh(jml, 1, MAKS_PORSI_BARIS) === null) galat.push(`Jumlah harus angka 1 sampai ${MAKS_PORSI_BARIS}, tanpa titik.`);
      if (catatan.length > 80) galat.push('Catatan lebih dari 80 huruf.');
    }
    hasil.push(galat.length
      ? { no: i + 1, mentah, galat: galat.join(' ') }
      : { no: i + 1, mentah, baris: { divisi, menu: menu.get(kunciNama(namaMenu)).id, jumlah: Number(jml), catatan }, namaMenu: menu.get(kunciNama(namaMenu)).nama });
  });
  return hasil;
}

const atas = (a, b) => (a + b - 1n) / b; // bagi, dibulatkan ke atas

export function belanja(data, tanggal) {
  const menu = new Map(data.menu.map((m) => [m.id, m]));
  const butuh = new Map();
  const tanpa = new Map();
  for (const r of barisTanggal(data, tanggal)) {
    const m = menu.get(r.menu);
    if (!m || !m.resep.length) {
      const nama = m ? m.nama : '(menu sudah tidak ada)';
      tanpa.set(nama, (tanpa.get(nama) || 0) + r.jumlah);
      continue;
    }
    for (const b of m.resep) {
      const s = jenisSatuan(b.satuan);
      const k = kunciBahan(b.bahan, b.satuan);
      const x = butuh.get(k) || { kunci: k, bahan: rapikan(b.bahan), jenis: s.jenis, satuan: b.satuan, dasar: 0n };
      x.dasar += BigInt(b.takar) * s.kali * BigInt(r.jumlah);
      butuh.set(k, x);
    }
  }
  const atur = new Map(data.bahan.map((b) => [kunciBahan(b.bahan, b.satuan), b]));
  const jenisPerNama = new Map();
  for (const x of butuh.values()) jenisPerNama.set(kunciNama(x.bahan), (jenisPerNama.get(kunciNama(x.bahan)) || 0) + 1);
  const persen = BigInt(100 + data.persen);
  let total = 0n;
  let belumHarga = 0;
  const baris = [...butuh.values()].sort((a, b) => a.bahan.localeCompare(b.bahan, 'id')).map((x) => {
    const set = atur.get(x.kunci);
    const kali = set ? jenisSatuan(set.satuan).kali : 1n;
    const perlu = atas(x.dasar * persen, 100n);
    const stok = BigInt(set?.stok ?? 0) * kali;
    const kurang = perlu > stok ? perlu - stok : 0n;
    const isi = set?.isi ? BigInt(set.isi) * kali : null;
    const kemasan = kurang === 0n ? 0n : isi ? atas(kurang, isi) : null;
    const beli = isi && kemasan !== null ? kemasan * isi : kurang;
    const harga = set?.harga ?? null;
    let subtotal = null;
    if (kurang === 0n) subtotal = 0n;
    else if (kemasan !== null && harga !== null) subtotal = kemasan * BigInt(harga);
    if (subtotal === null) belumHarga += 1;
    else total += subtotal;
    return { ...x, perlu, stok, isi, kemasan, beli, harga, subtotal, bentrok: jenisPerNama.get(kunciNama(x.bahan)) > 1 };
  });
  return { baris, total, lengkap: belumHarga === 0 && tanpa.size === 0, belumHarga, tanpaResep: [...tanpa] };
}

export function csvRekap(data, tanggal) {
  const rows = [['tanggal', 'divisi', 'kode', 'menu', 'jumlah', 'catatan']];
  for (const d of rekap(data, tanggal).divisi) for (const r of d.rows) rows.push([tanggal, d.divisi, d.kode, r.namaMenu, r.jumlah, r.catatan]);
  return csv(rows);
}

export function csvBelanja(data, tanggal) {
  const h = belanja(data, tanggal);
  const rows = [['bahan', 'kebutuhan', 'stok', 'isi kemasan', 'jumlah kemasan', 'dibeli', 'harga per kemasan', 'subtotal']];
  for (const b of h.baris) {
    rows.push([b.bahan, tulisJumlah(b.perlu, b.jenis), tulisJumlah(b.stok, b.jenis), b.isi ? tulisJumlah(b.isi, b.jenis) : '',
      b.kemasan === null ? '' : b.kemasan, tulisJumlah(b.beli, b.jenis), b.harga ?? '', b.subtotal ?? '']);
  }
  for (const [nama, n] of h.tanpaResep) rows.push([`BELUM TERHITUNG: ${nama} (${n} porsi)`]);
  rows.push([h.lengkap ? 'total' : 'total BELUM LENGKAP', '', '', '', '', '', '', h.total]);
  return csv(rows);
}
