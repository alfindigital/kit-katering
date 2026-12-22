// Jadwal oven: pecah pesanan jadi panggangan, susun mundur, lalu periksa. Murni.
import { keMenit, hariDari, waktuDari, geserHari, tulisWaktu, tulisJam } from './tanggal.js';

export const MAKS_PER_PESANAN = 200;
export const MAKS_PANGGANGAN = 2000;
export const HARI_MUNDUR = 7;

// Sidik pendek (cyrb53) dari isian yang menentukan sebuah jadwal. Berubah berarti jadwal lama sudah basi.
export function sidik(...isi) {
  const s = JSON.stringify(isi);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
const isiPesanan = (o, p) => [o.id, o.produk, o.jumlah, o.tanggal, o.jam, p.isi, p.loyang, p.menit, p.dingin, p.kemas];
// Alasan "tidak muat" bergantung pada semuanya: oven, semua pesanan, dan panggangan yang sudah punya tempat.
const sidikSemua = (data, panggangan, jadwal) => {
  const { daftar, mulai, selesai, loyang, jeda } = data.oven;
  return sidik(daftar.map((o) => o.id), mulai, selesai, loyang, jeda, panggangan.map((b) => [b.id, b.sidik]),
    jadwal.filter((j) => j.mulai).map((j) => `${j.pesanan}#${j.ke} ${j.oven} ${j.mulai} ${j.kunci}`).sort());
};

export const jumlahPanggangan = (jumlah, produk) => Math.ceil(jumlah / (produk.isi * produk.loyang));

// Semua panggangan yang dibutuhkan, plus pesanan yang tidak bisa dipecah.
export function pecah(data) {
  const produk = new Map(data.produk.map((p) => [p.id, p]));
  const panggangan = [];
  const lewat = [];
  data.pesanan.forEach((o, urut) => {
    const p = produk.get(o.produk);
    if (!p) { lewat.push({ pesanan: o, alasan: 'Produknya sudah tidak ada.' }); return; }
    const n = jumlahPanggangan(o.jumlah, p);
    if (n > MAKS_PER_PESANAN) { lewat.push({ pesanan: o, alasan: `Butuh ${n} panggangan, batasnya ${MAKS_PER_PESANAN} per pesanan.` }); return; }
    if (panggangan.length + n > MAKS_PANGGANGAN) { lewat.push({ pesanan: o, alasan: `Sudah lebih dari ${MAKS_PANGGANGAN} panggangan. Hapus pesanan lama.` }); return; }
    const penuh = p.isi * p.loyang;
    const ambil = keMenit(o.tanggal, o.jam);
    const tanda = sidik(isiPesanan(o, p));
    for (let ke = 1; ke <= n; ke += 1) {
      const kue = ke < n ? penuh : o.jumlah - penuh * (n - 1);
      panggangan.push({
        id: `${o.id}#${ke}`, pesananId: o.id, urut, ke, n, pemesan: o.pemesan, produk: p, kue,
        loyang: Math.ceil(kue / p.isi), ambil, batas: ambil - p.kemas - p.dingin, sidik: tanda,
      });
    }
  });
  return { panggangan, lewat };
}

export const namaPanggangan = (b) => `${b.produk.nama} untuk ${b.pemesan}${b.n > 1 ? ` (${b.ke}/${b.n})` : ''}`;

// Jendela jam kerja yang dimulai pada hari itu. Selesai <= mulai berarti melewati tengah malam.
function pembuatJendela(set) {
  const simpan = new Map();
  return (hari) => {
    let w = simpan.get(hari);
    if (!w) {
      w = [keMenit(hari, set.mulai), keMenit(set.selesai <= set.mulai ? geserHari(hari, 1) : hari, set.selesai)];
      simpan.set(hari, w);
    }
    return w;
  };
}
const keMenitTeks = (w) => keMenit(w.slice(0, 10), w.slice(11));
const sepanjangHari = (set) => set.mulai === set.selesai;

// Waktu mulai paling lambat <= s yang muat di jam kerja. null kalau tidak ada sebelum batasBawah.
function dalamJendela(set, jendela, s, lama, batasBawah) {
  if (sepanjangHari(set)) return s;
  for (let hari = hariDari(s); ; hari = geserHari(hari, -1)) {
    const [a, b] = jendela(hari);
    const c = Math.min(s, b - lama);
    if (c >= a) return c;
    if (a < batasBawah) return null;
  }
}

// Blok sibuk satu oven, sudah dilebarkan sebesar jeda, urut dan tidak bertumpuk.
function blokOven() {
  const blok = [];
  const cariAwal = (t) => { // indeks blok pertama yang mulainya >= t
    let lo = 0;
    let hi = blok.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (blok[m][0] < t) lo = m + 1; else hi = m; }
    return lo;
  };
  return {
    bentur(s, e) { // awal blok paling akhir yang menabrak [s, e), atau null
      const i = cariAwal(e) - 1;
      return i >= 0 && blok[i][1] > s ? blok[i][0] : null;
    },
    tambah(a, b) {
      let i = cariAwal(a);
      if (i > 0 && blok[i - 1][1] >= a) i -= 1;
      let j = i;
      while (j < blok.length && blok[j][0] <= b) { a = Math.min(a, blok[j][0]); b = Math.max(b, blok[j][1]); j += 1; }
      blok.splice(i, j - i, [a, b]);
    },
  };
}

// Pemakaian loyang sebagai anak tangga: pakai[i] berlaku dari waktu[i] sampai waktu[i+1].
function tanggaLoyang() {
  const waktu = [-Infinity];
  const pakai = [0];
  const posisi = (t) => { // indeks anak tangga yang memuat t
    let lo = 0;
    let hi = waktu.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (waktu[m] <= t) lo = m; else hi = m - 1; }
    return lo;
  };
  const belah = (t) => {
    const i = posisi(t);
    if (waktu[i] === t) return i;
    waktu.splice(i + 1, 0, t);
    pakai.splice(i + 1, 0, pakai[i]);
    return i + 1;
  };
  return {
    tambah(a, b, n) {
      const i = belah(a);
      const j = belah(b);
      for (let k = i; k < j; k += 1) pakai[k] += n;
    },
    // awal rentang penuh paling akhir yang memotong [a, b) dengan pemakaian > batas, atau null
    penuh(a, b, batas) {
      let i = posisi(b - 1);
      while (i >= 0 && (i === waktu.length - 1 || waktu[i + 1] > a)) {
        if (pakai[i] > batas) {
          while (i > 0 && pakai[i - 1] > batas) i -= 1;
          return waktu[i];
        }
        i -= 1;
      }
      return null;
    },
  };
}

// Susun otomatis: yang terkunci tetap, sisanya diletakkan selambat mungkin. Cara serakah, bukan yang paling hemat.
export function susun(data) {
  const set = data.oven;
  const { panggangan } = pecah(data);
  const jendela = pembuatJendela(set);
  const blok = new Map(set.daftar.map((o) => [o.id, blokOven()]));
  const loyang = tanggaLoyang();
  const kunci = new Map(data.jadwal.filter((j) => j.kunci).map((j) => [`${j.pesanan}#${j.ke}`, j]));
  const hasil = [];
  const pasang = (b, ovenId, s) => {
    blok.get(ovenId)?.tambah(s - set.jeda, s + b.produk.menit + set.jeda);
    loyang.tambah(s, s + b.produk.menit + b.produk.dingin, b.loyang);
  };
  const bebas = [];
  for (const b of panggangan) {
    const k = kunci.get(b.id);
    if (k) { pasang(b, k.oven, keMenitTeks(k.mulai)); hasil.push({ ...k }); }
    else bebas.push(b);
  }
  bebas.sort((x, y) => y.batas - x.batas || y.produk.menit - x.produk.menit || x.urut - y.urut || y.ke - x.ke);
  for (const b of bebas) {
    const lama = b.produk.menit;
    const tahan = lama + b.produk.dingin;
    const gagal = (alasan) => hasil.push({ pesanan: b.pesananId, ke: b.ke, oven: '', mulai: '', kunci: false, gagal: alasan });
    if (!set.daftar.length) { gagal('Belum ada oven.'); continue; }
    if (set.loyang !== null && b.loyang > set.loyang) { gagal(`Sekali panggang butuh ${b.loyang} loyang, kamu punya ${set.loyang}.`); continue; }
    const [a0, b0] = jendela(hariDari(b.ambil));
    if (!sepanjangHari(set) && lama > b0 - a0) { gagal(`Lama oven ${lama} menit lebih panjang dari jam kerja oven.`); continue; }
    const bawah = b.batas - HARI_MUNDUR * 1440;
    let terbaik = null;
    for (const o of set.daftar) {
      let s = b.batas - lama;
      while (s >= bawah) {
        s = dalamJendela(set, jendela, s, lama, bawah);
        if (s === null || s < bawah || (terbaik && s <= terbaik.s)) break;
        // Jam yang terulang saat ganti jam musim tidak bisa disimpan sebagai teks, jadi dilewati.
        if (keMenitTeks(waktuDari(s)) !== s) { s -= 1; continue; }
        const x = blok.get(o.id).bentur(s, s + lama);
        if (x !== null) { s = x - lama; continue; }
        if (set.loyang !== null) {
          const t = loyang.penuh(s, s + tahan, set.loyang - b.loyang);
          if (t !== null) { s = t - tahan; continue; }
        }
        terbaik = { oven: o.id, s };
        break;
      }
    }
    if (!terbaik) { gagal(`Tidak ketemu celah oven${set.loyang !== null ? ' dan loyang' : ''} dalam ${HARI_MUNDUR} hari sebelum batas ${tulisWaktu(b.batas)}.`); continue; }
    pasang(b, terbaik.oven, terbaik.s);
    hasil.push({ pesanan: b.pesananId, ke: b.ke, oven: terbaik.oven, mulai: waktuDari(terbaik.s), kunci: false, gagal: '', sidik: b.sidik });
  }
  const tanda = sidikSemua(data, panggangan, hasil);
  for (const j of hasil) if (!j.mulai) j.sidik = tanda;
  return hasil;
}

// Gabungkan jadwal tersimpan dengan pesanan sekarang dan cari semua masalahnya.
export function periksa(data, sekarang) {
  const set = data.oven;
  const { panggangan, lewat } = pecah(data);
  const jendela = pembuatJendela(set);
  const jadwal = new Map(data.jadwal.map((j) => [`${j.pesanan}#${j.ke}`, j]));
  const namaOven = new Map(set.daftar.map((o) => [o.id, o.nama]));
  const baris = [];
  const belum = [];
  const gagal = [];
  const masalah = [];
  const catat = (jenis, teks, ...kena) => {
    masalah.push({ jenis, teks, ids: kena.map((r) => r.id) });
    for (const r of kena) r.masalah.push(teks);
  };
  const adaId = new Set(panggangan.map((b) => b.id));
  const tandaSemua = data.jadwal.some((j) => !j.mulai) ? sidikSemua(data, panggangan, data.jadwal.filter((j) => adaId.has(`${j.pesanan}#${j.ke}`))) : '';
  for (const b of panggangan) {
    const j = jadwal.get(b.id);
    const basi = j && (j.mulai ? j.sidik && j.sidik !== b.sidik : j.sidik !== tandaSemua);
    // susunan otomatis yang basi dianggap belum disusun, supaya angka atau alasan lama tidak dipercaya
    if (!j || (basi && !j.kunci)) { belum.push(b); continue; }
    if (!j.mulai) { gagal.push({ ...b, alasan: j.gagal }); continue; }
    const mulai = keMenitTeks(j.mulai);
    const keluar = mulai + b.produk.menit;
    baris.push({ ...b, oven: j.oven, namaOven: namaOven.get(j.oven) || '', kunci: j.kunci, sidikLama: j.sidik, basi: !!basi, mulai, keluar, dingin: keluar + b.produk.dingin, masalah: [] });
  }
  baris.sort((x, y) => x.mulai - y.mulai || x.urut - y.urut || x.ke - y.ke);

  for (const r of baris) {
    const nama = namaPanggangan(r);
    const hari = hariDari(r.mulai);
    if (r.basi) catat('berubah', `${nama}: jamnya dikunci sebelum pesanan atau produknya diubah. Cek lewat Ubah jam, atau buka kuncinya lalu susun ulang.`, r);
    if (!r.namaOven) catat('oven', `${nama}: ovennya sudah tidak ada.`, r);
    if (r.keluar > r.batas) catat('telat', `${nama}: terlambat ${r.keluar - r.batas} menit untuk jam ambil ${tulisWaktu(r.ambil, hari)}.`, r);
    if (!sepanjangHari(set) && ![geserHari(hari, -1), hari].some((h) => { const [a, b] = jendela(h); return a <= r.mulai && r.keluar <= b; })) {
      catat('jam', `${nama}: di luar jam kerja oven.`, r);
    }
    if (r.mulai < sekarang) catat('lewat', `${nama}: waktu masuk oven ${tulisWaktu(r.mulai)} sudah lewat.`, r);
  }

  // Benturan: urut per oven, bandingkan dengan yang mulainya belum lewat batas jeda.
  let benturan = 0;
  for (const o of set.daftar) {
    const rs = baris.filter((r) => r.oven === o.id);
    for (let i = 0; i < rs.length; i += 1) {
      for (let k = i + 1; k < rs.length && rs[k].mulai < rs[i].keluar + set.jeda && benturan < 300; k += 1) {
        const a = rs[i];
        const c = rs[k];
        const tumpuk = Math.min(a.keluar, c.keluar) - c.mulai;
        const apa = tumpuk > 0 ? `benturan ${tumpuk} menit` : `jeda kurang ${a.keluar + set.jeda - c.mulai} menit`;
        catat('benturan', `${o.nama}, ${tulisWaktu(c.mulai)}: ${apa} antara ${namaPanggangan(a)} dan ${namaPanggangan(c)}.`, a, c);
        benturan += 1;
      }
    }
  }

  if (set.loyang !== null) {
    const ubah = new Map();
    for (const r of baris) {
      ubah.set(r.mulai, (ubah.get(r.mulai) || 0) + r.loyang);
      ubah.set(r.dingin, (ubah.get(r.dingin) || 0) - r.loyang);
    }
    let pakai = 0;
    let awal = null;
    let puncak = 0;
    for (const t of [...ubah.keys()].sort((a, b) => a - b)) {
      pakai += ubah.get(t);
      if (pakai > set.loyang) {
        awal ??= t;
        puncak = Math.max(puncak, pakai - set.loyang);
      } else if (awal !== null) {
        const kena = baris.filter((r) => r.mulai < t && r.dingin > awal);
        catat('loyang', `${tulisWaktu(awal)} sampai ${tulisWaktu(t, hariDari(awal))}: loyang kurang ${puncak}.`, ...kena);
        awal = null;
        puncak = 0;
      }
    }
  }
  return { baris, belum, gagal, lewat, masalah };
}

// Teks urutan kerja untuk disalin atau dikirim.
export function teksJadwal(data, hasil, tulisHari) {
  const out = ['Jadwal oven'];
  let hari = '';
  for (const r of hasil.baris) {
    const h = hariDari(r.mulai);
    if (h !== hari) { hari = h; out.push('', tulisHari(h)); }
    out.push(`${tulisJam(r.mulai)}-${tulisWaktu(r.keluar, h)} ${r.namaOven || '?'}: ${namaPanggangan(r)}, ${r.kue} kue, ${r.loyang} loyang${r.produk.suhu === null ? '' : `, ${r.produk.suhu}°C`}. Dingin ${tulisWaktu(r.dingin, h)}, ambil ${tulisWaktu(r.ambil, h)}.${r.masalah.length ? ' PERIKSA.' : ''}`);
  }
  if (hasil.masalah.length) out.push('', 'PERIKSA:', ...hasil.masalah.slice(0, 50).map((m) => `- ${m.teks}`), ...(hasil.masalah.length > 50 ? [`- dan ${hasil.masalah.length - 50} lagi di aplikasi`] : []));
  for (const g of hasil.gagal) out.push('', `TIDAK MUAT: ${namaPanggangan(g)}. ${g.alasan}`);
  for (const b of hasil.belum) out.push('', `BELUM DISUSUN: ${namaPanggangan(b)}.`);
  for (const l of hasil.lewat) out.push('', `TIDAK DIHITUNG: ${l.pesanan.pemesan}, ${l.pesanan.jumlah} kue. ${l.alasan}`);
  return out.join('\n');
}
