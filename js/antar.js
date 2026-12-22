// Zona antar: beban kurir per zona dan jam, serta rekap yang aman dibagikan. Murni.
import { keMenit, tulisJam, tulisWaktu, tulisHari, hariDari } from './tanggal.js';

export const kurirSiap = (k) => k.jumlah !== null && k.kapPesanan !== null;

function kelompok(data) {
  const zona = new Map(data.zona.map((z) => [z.id, z]));
  const peta = new Map();
  for (const p of data.permintaan) {
    const k = `${p.tanggal} ${p.jam} ${p.zona}`;
    const x = peta.get(k) || { tanggal: p.tanggal, jam: p.jam, zona: zona.get(p.zona), pesanan: 0, kotak: 0, ids: [] };
    x.pesanan += p.pesanan;
    x.kotak += p.kotak;
    x.ids.push(p.id);
    peta.set(k, x);
  }
  return [...peta.values()];
}

export function hitungAntar(data, tanggal) {
  const k = data.kurir;
  const semua = kelompok(data).filter((x) => x.zona).map((x) => {
    const tiba = keMenit(x.tanggal, x.jam);
    let jalan = null;
    let lebih = 0;
    let lebihKotak = 0;
    if (kurirSiap(k)) {
      jalan = Math.max(Math.ceil(x.pesanan / k.kapPesanan), k.kapKotak === null ? 0 : Math.ceil(x.kotak / k.kapKotak));
      lebih = Math.max(0, x.pesanan - k.kapPesanan);
      lebihKotak = k.kapKotak === null ? 0 : Math.max(0, x.kotak - k.kapKotak);
    }
    return { ...x, tiba, berangkat: tiba - x.zona.menit, pulang: tiba + x.zona.menit, jalan, lebih, lebihKotak, ongkir: x.pesanan * x.zona.ongkir };
  }).sort((a, b) => a.tiba - b.tiba || a.zona.nama.localeCompare(b.zona.nama, 'id'));
  const baris = semua.filter((x) => x.tanggal === tanggal);

  const peringatan = [];
  if (kurirSiap(k)) {
    // Kurir sibuk dari berangkat sampai pulang. Zona 0 menit tetap dihitung satu menit.
    const ubah = new Map();
    const tambah = (t, n) => ubah.set(t, (ubah.get(t) || 0) + n);
    for (const x of semua) { tambah(x.berangkat, x.jalan); tambah(Math.max(x.pulang, x.berangkat + 1), -x.jalan); }
    let sibuk = 0;
    let awal = null;
    let puncak = 0;
    for (const t of [...ubah.keys()].sort((a, b) => a - b)) {
      sibuk += ubah.get(t);
      if (sibuk > k.jumlah) {
        awal ??= t;
        puncak = Math.max(puncak, sibuk);
      } else if (awal !== null) {
        const kena = baris.filter((x) => x.berangkat < t && Math.max(x.pulang, x.berangkat + 1) > awal);
        if (kena.length) peringatan.push({ awal, akhir: t, butuh: puncak, teks: `Antara ${tulisWaktu(awal, tanggal)} dan ${tulisWaktu(t, tanggal)} butuh ${puncak} perjalanan sekaligus, kurirmu ${k.jumlah}. Terlibat: ${kena.map((x) => `${x.zona.nama} ${tulisJam(x.tiba)} (${x.jalan})`).join(', ')}.` });
        awal = null;
        puncak = 0;
      }
    }
  }
  return {
    baris, peringatan,
    yatim: data.permintaan.filter((p) => p.tanggal === tanggal && !data.zona.some((z) => z.id === p.zona)).length,
    ongkir: baris.reduce((a, x) => a + x.ongkir, 0),
  };
}

// Rekap untuk dibagikan. Kelompok di bawah ambang disembunyikan. Kalau angka tersembunyi masih bisa
// ditebak pasti oleh orang yang tahu totalnya, kelompok kecil berikutnya ikut disembunyikan.
export function rekapAman(baris, ambang) {
  const urut = [...baris].sort((a, b) => a.pesanan - b.pesanan);
  let n = urut.findIndex((x) => x.pesanan >= ambang);
  if (n < 0) n = urut.length;
  const kecil = n;
  if (kecil > 0) {
    let jumlah = urut.slice(0, n).reduce((a, x) => a + x.pesanan, 0);
    // Perkiraan penebak paling pintar: tahu totalnya, tahu kelompok kecil 1..ambang-1, dan tahu
    // kelompok tambahan yang ikut disembunyikan ada di antara ambang dan angka terkecil yang tampil.
    const masihBisaDitebak = () => {
      const tambahan = n - kecil;
      const atas = n < urut.length ? urut[n].pesanan - 1 : Infinity;
      const minLain = kecil - 1 + tambahan * ambang;
      const maksLain = (kecil - 1) * (ambang - 1) + (tambahan ? tambahan * atas : 0);
      return Math.min(ambang - 1, jumlah - minLain) <= Math.max(1, jumlah - maksLain);
    };
    while (n < urut.length && masihBisaDitebak()) {
      // yang angkanya sama disembunyikan bersama, supaya urutan baris tidak jadi petunjuk
      const v = urut[n].pesanan;
      while (n < urut.length && urut[n].pesanan === v) { jumlah += v; n += 1; }
    }
  }
  const sembunyi = new Set(urut.slice(0, n));
  return { tampil: baris.filter((x) => !sembunyi.has(x)), adaSembunyi: n > 0 };
}

// Sengaja tanpa total seluruhnya, tanpa ongkir, dan tanpa jumlah kelompok yang disembunyikan.
export function teksRekap(baris, ambang, tanggal) {
  const { tampil, adaSembunyi } = rekapAman(baris, ambang);
  const out = [`Rekap antar ${tulisHari(tanggal)}`];
  for (const x of tampil) out.push(`${tulisWaktu(x.tiba, tanggal)} ${x.zona.nama}: ${x.pesanan} pesanan, ${x.kotak} kotak. Berangkat paling lambat ${tulisWaktu(x.berangkat, hariDari(x.tiba))}.`);
  if (!tampil.length) out.push('Tidak ada kelompok yang bisa ditampilkan.');
  if (adaSembunyi) out.push('Sebagian kelompok kecil tidak ditampilkan untuk menjaga privasi.');
  return out.join('\n');
}
