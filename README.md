# Kit Katering

Tiga alat hitung untuk katering rumahan dan pembuat kue prapesan. Jalan di browser HP, tanpa akun, dan tetap bisa dibuka tanpa internet sesudah dikunjungi sekali.

**Coba langsung:** https://kit-katering.pages.dev

## Alatnya

**Jadwal Oven.** Jam berapa tiap kue harus masuk oven supaya siap saat diambil. Pesanan dipecah jadi panggangan, lalu disusun mundur dari jam ambil. Tandanya muncul kalau oven bentrok, loyang kurang, telat, di luar jam kerja, atau waktunya sudah lewat. Bisa dicetak A4 dan disalin sebagai teks.

**Rekap Dapur.** Total porsi per menu dan per lauk, rincian per divisi, catatan khusus, label kotak berkode (21 atau 24 per lembar A4, atau garis potong), dan daftar belanja yang dibulatkan ke isi kemasan pemasok.

**Zona Antar.** Pesanan per zona dan jam tiba, jumlah perjalanan kurir, jam berangkat paling lambat, ongkir, dan rekap yang menyembunyikan kelompok kecil.

## Batas yang perlu diketahui

- Susunan oven otomatis memakai cara sederhana (serakah). Hasilnya bukan yang paling hemat. Kalau ada yang "tidak muat", belum tentu mustahil.
- Pencarian mundur paling jauh 7 hari sebelum batas keluar oven.
- Hitungan kurir menganggap sibuk selama 2 × menit perjalanan, tanpa waktu serah terima.
- Data hanya ada di browser ini. Hapus data situs atau ganti HP berarti hilang, jadi unduh cadangan. Cadangan tidak dikunci kata sandi.
- Tidak ada akun, server, peta, pembayaran, stok gudang, atau laporan laba.

| Isian | Paling banyak |
|---|---|
| Oven | 10 |
| Pesanan oven | 300 (2.000 panggangan, 200 per pesanan) |
| Baris rekap per tanggal | 300 |
| Porsi (label) per tanggal | 3.000 |
| Baris rekap tersimpan, baris antar tersimpan | 2.000 |

## Menjalankan sendiri

Perlu Node 22 atau lebih baru. Tidak ada dependensi dan tidak ada build.

```
npm start     # http://localhost:8080
npm test      # dijalankan di zona waktu Asia/Jakarta dan America/New_York
npm run icons
```

Untuk dipasang di hosting statis, unggah `index.html`, `404.html`, `css`, `js`, `icons`, `manifest.webmanifest`, `sw.js`, `_headers`, `og.png`, `robots.txt`, `sitemap.xml`, dan `llms.txt`. Tes dan README tidak perlu ikut. `_headers` dipakai Cloudflare Pages. Naikkan `VERSI` di `sw.js` setiap kali berkas aplikasi berubah.

## Data

Satu kunci `localStorage`: `kit-katering:v1`. Data contoh disimpan di kunci terpisah, `kit-katering:contoh:v1`. Catatan yang rusak dipisah dan tidak dihitung, isinya tetap disimpan dan ikut cadangan. Kalau seluruh isi tidak terbaca, aplikasi tidak menimpanya dan menawarkan unduh isi mentah.

## Lisensi

MIT.
